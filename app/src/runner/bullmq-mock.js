/* O‘quv BullMQ (sandbox, classic script): BullMQ 6 API’sining asosiy qismi.
   Queue, Worker, QueueEvents, Job, UnrecoverableError, job scheduler’lar (every), deduplication,
   jobId, attempts + backoff (fixed/exponential/jitter/custom), delay, priority, lifo, limiter,
   removeOnComplete/removeOnFail. Server yo‘q — navbatlar shu ishga tushirish davomida xotirada.
   Vaqt window.setTimeout / Date.now orqali — vi.useFakeTimers() bilan ishlaydi. */
(function () {
  var queues = {}
  var schedSeq = 0

  function Q(name) {
    if (!queues[name]) queues[name] = { name: name, jobs: new Map(), seq: 0, enq: 0, paused: false, workers: [], events: [], schedulers: new Map(), dedup: new Map(), kickPending: false, rr: 0, limited: [] }
    return queues[name]
  }
  function clone(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)) }

  /* --- kichik EventEmitter --- */
  function emitterize(o) {
    o._ls = {}
    o.on = function (ev, fn) { (o._ls[ev] = o._ls[ev] || []).push(fn); return o }
    o.addListener = o.on
    o.once = function (ev, fn) { var w = function () { o.off(ev, w); fn.apply(null, arguments) }; return o.on(ev, w) }
    o.off = function (ev, fn) { o._ls[ev] = (o._ls[ev] || []).filter(function (f) { return f !== fn }); return o }
    o.removeListener = o.off
    o.removeAllListeners = function (ev) { if (ev) delete o._ls[ev]; else o._ls = {}; return o }
    o.emit = function (ev) {
      var args = Array.prototype.slice.call(arguments, 1)
      ;(o._ls[ev] || []).slice().forEach(function (fn) {
        try { fn.apply(null, args) } catch (e) { console.error(e) }
      })
      return !!(o._ls[ev] && o._ls[ev].length)
    }
    return o
  }
  function emitQ(q, ev, payload) { q.events.forEach(function (qe) { qe.emit(ev, payload, String(Date.now())) }) }

  /* --- xatolar --- */
  function mkErr(name) {
    function E(message) { var e = new Error(message); e.name = name; Object.setPrototypeOf(e, E.prototype); return e }
    E.prototype = Object.create(Error.prototype); E.prototype.constructor = E; E.prototype.name = name
    return E
  }
  var UnrecoverableError = mkErr('UnrecoverableError')
  var DelayedError = mkErr('DelayedError')

  /* --- Job --- */
  function Job(q, name, data, opts, id) {
    this.queueName = q.name
    this.name = name
    this.data = clone(data === undefined ? {} : data)
    this.opts = opts
    this.id = id
    this.timestamp = Date.now()
    this.delay = opts.delay || 0
    this.priority = opts.priority || 0
    this.attemptsMade = 0
    this.attemptsStarted = 0
    this.progress = 0
    this.returnvalue = null
    this.failedReason = undefined
    this.stacktrace = []
    this.processedOn = undefined
    this.finishedOn = undefined
    this.deduplicationId = opts.deduplication ? String(opts.deduplication.id) : undefined
    Object.defineProperty(this, '_q', { value: q })
    Object.defineProperty(this, '_state', { value: 'waiting', writable: true })
    Object.defineProperty(this, '_logs', { value: [] })
    var self = this
    var d = {}
    d.p = new Promise(function (res, rej) { d.res = res; d.rej = rej })
    d.p.catch(function () {})
    Object.defineProperty(this, '_done', { value: d })
  }
  Job.prototype.updateProgress = function (p) {
    this.progress = clone(p)
    if (this._worker) this._worker.emit('progress', this, this.progress)
    emitQ(this._q, 'progress', { jobId: this.id, data: this.progress })
    return Promise.resolve()
  }
  Job.prototype.log = function (row) { this._logs.push(String(row)); return Promise.resolve(this._logs.length) }
  Job.prototype.getState = function () { return Promise.resolve(this._q.jobs.get(this.id) === this ? this._state : 'unknown') }
  ;['completed', 'failed', 'active', 'waiting', 'delayed'].forEach(function (s) {
    Job.prototype['is' + s[0].toUpperCase() + s.slice(1)] = function () { return Promise.resolve(this._state === s || (s === 'waiting' && this._state === 'prioritized')) }
  })
  Job.prototype.remove = function () {
    if (this._state === 'active') return Promise.reject(new Error('Faol (active) vazifani o‘chirib bo‘lmaydi'))
    this._q.jobs.delete(this.id); return Promise.resolve()
  }
  Job.prototype.retry = function () {
    if (this._state !== 'failed' && this._state !== 'completed') return Promise.reject(new Error('Faqat failed/completed vazifani retry qilish mumkin'))
    this.failedReason = undefined; this.finishedOn = undefined; this.returnvalue = null
    enqueue(this); kick(this._q)
    return Promise.resolve()
  }
  Job.prototype.waitUntilFinished = function () { return this._done.p }
  Job.prototype.toJSON = function () {
    var o = {}
    for (var k in this) if (Object.prototype.hasOwnProperty.call(this, k) && k !== '_worker') o[k] = this[k]
    return o
  }
  Job.fromId = function (queue, id) { return queue.getJob(id) }

  function enqueue(job) {
    var q = job._q
    q.enq++
    job._enq = job.opts.lifo ? -q.enq : q.enq
    job._state = job.priority > 0 ? 'prioritized' : 'waiting'
    emitQ(q, 'waiting', { jobId: job.id })
  }
  function delayJob(job, ms) {
    job._state = 'delayed'
    job.delay = ms
    job._delayUntil = Date.now() + ms
    emitQ(job._q, 'delayed', { jobId: job.id, delay: job._delayUntil })
    setTimeout(function () {
      if (job._q.jobs.get(job.id) !== job || job._state !== 'delayed') return
      enqueue(job); kick(job._q)
    }, ms)
  }

  function nextJob(q) {
    var best = null
    q.jobs.forEach(function (j) {
      if (j._state !== 'waiting' && j._state !== 'prioritized') return
      if (!best) { best = j; return }
      // ustuvorligi berilmagan (0) vazifalar oldin; keyin priority kichigi; teng bo‘lsa navbat tartibi
      var a = j.priority || 0, b = best.priority || 0
      if (a === 0 && b !== 0) { best = j; return }
      if (a !== 0 && b === 0) return
      if (a < b || (a === b && j._enq < best._enq)) best = j
    })
    return best
  }

  function kick(q) {
    if (q.kickPending) return
    q.kickPending = true
    Promise.resolve().then(function () { q.kickPending = false; pump(q) })
  }

  function limiterOf(q) {
    for (var i = 0; i < q.workers.length; i++) if (q.workers[i].opts.limiter) return q.workers[i].opts.limiter
    return null
  }

  function pump(q) {
    if (q.paused) return
    var lim = limiterOf(q)
    for (var guard = 0; guard < 10000; guard++) {
      var ws = q.workers.filter(function (w) { return w._running && !w._paused && !w.closing && w._active < w.concurrency })
      if (!ws.length) return
      if (lim) {
        var now = Date.now()
        q.limited = q.limited.filter(function (t) { return t > now - lim.duration })
        if (q.limited.length >= lim.max) {
          var wait = q.limited[0] + lim.duration - now
          if (!q.limitTimer) q.limitTimer = setTimeout(function () { q.limitTimer = null; kick(q) }, wait)
          return
        }
      }
      var job = nextJob(q)
      if (!job) return
      var w = ws[q.rr++ % ws.length]
      if (lim) q.limited.push(Date.now())
      start(w, job)
    }
  }

  function start(w, job) {
    var q = job._q
    w._active++
    var prev = job._state
    job._state = 'active'
    job.attemptsStarted++
    job.processedOn = Date.now()
    Object.defineProperty(job, '_worker', { value: w, writable: true, configurable: true })
    w.emit('active', job, prev)
    emitQ(q, 'active', { jobId: job.id, prev: prev })
    var token = 'tok-' + job.id + '-' + job.attemptsStarted
    Promise.resolve()
      .then(function () { return w.processor(job, token) })
      .then(function (res) { finishOk(w, job, res) }, function (err) { finishFail(w, job, err) })
  }

  function trim(q, state, keep) {
    if (keep === true) keep = { count: 0 }
    else if (typeof keep === 'number') keep = { count: keep }
    if (!keep || keep === false) return
    var list = []
    q.jobs.forEach(function (j) { if (j._state === state) list.push(j) })
    list.sort(function (a, b) { return b.finishedOn - a.finishedOn })
    var now = Date.now()
    list.forEach(function (j, i) {
      var tooMany = keep.count != null && i >= keep.count
      var tooOld = keep.age != null && now - j.finishedOn > keep.age * 1000
      if (tooMany || tooOld) q.jobs.delete(j.id)
    })
  }

  function clearDedup(job) {
    var q = job._q
    if (!job.deduplicationId) return
    var d = q.dedup.get(job.deduplicationId)
    if (d && d.jobId === job.id && d.until == null) q.dedup.delete(job.deduplicationId)
  }

  function afterJob(w, q) {
    w._active--
    if (w.closing && w._active === 0 && w._closeRes) w._closeRes()
    if (!nextJob(q) && w._active === 0) w.emit('drained')
    kick(q)
  }

  function finishOk(w, job, res) {
    var q = job._q
    job.returnvalue = res === undefined ? null : clone(res)
    job.attemptsMade++                       // BullMQ: muvaffaqiyatli urinish ham sanaladi
    job._state = 'completed'
    job.finishedOn = Date.now()
    clearDedup(job)
    w.emit('completed', job, job.returnvalue, 'active')
    emitQ(q, 'completed', { jobId: job.id, returnvalue: job.returnvalue, prev: 'active' })
    job._done.res(job.returnvalue)
    trim(q, 'completed', job.opts.removeOnComplete)
    afterJob(w, q)
  }

  function backoffDelay(w, job, err) {
    var b = job.opts.backoff
    if (b == null) return 0
    if (typeof b === 'number') b = { type: 'fixed', delay: b }
    var d = b.delay || 0, n = job.attemptsMade
    var ms
    if (b.type === 'fixed') ms = d
    else if (b.type === 'exponential') ms = Math.round(Math.pow(2, n - 1) * d)
    else {
      var fn = w.opts.settings && w.opts.settings.backoffStrategy
      if (!fn) throw new Error('Noma’lum backoff turi "' + b.type + '" — Worker opts.settings.backoffStrategy kerak')
      ms = fn(n, b.type, err, job)
    }
    if (b.jitter) ms = Math.floor(Math.random() * ms * b.jitter + ms * (1 - b.jitter))
    return ms
  }

  function finishFail(w, job, err) {
    var q = job._q
    if (!(err instanceof Error)) {
      console.warn('[BullMQ] processor Error obyektini otishi kerak (throw new Error(...)), olingan: ' + String(err))
      err = new Error(String(err))
    }
    job.attemptsMade++
    job.failedReason = err.message
    job.stacktrace.push(err.stack || String(err))
    var max = job.opts.attempts || 1
    var final = err.name === 'UnrecoverableError' || job.attemptsMade >= max
    if (final) {
      job._state = 'failed'
      job.finishedOn = Date.now()
      clearDedup(job)
    } else {
      var ms = 0
      try { ms = backoffDelay(w, job, err) } catch (e) { console.error(e.message) }
      if (ms > 0) delayJob(job, ms); else enqueue(job)
    }
    w.emit('failed', job, err, 'active')
    if (final) {
      emitQ(q, 'failed', { jobId: job.id, failedReason: job.failedReason, prev: 'active' })
      if (max > 1 && job.attemptsMade >= max) emitQ(q, 'retries-exhausted', { jobId: job.id, attemptsMade: job.attemptsMade })
      job._done.rej(err)
      trim(q, 'failed', job.opts.removeOnFail)
    }
    afterJob(w, q)
  }

  /* --- Queue --- */
  function Queue(name, opts, backendFactory) {
    if (!(this instanceof Queue)) throw new TypeError("Queue'ni new bilan yarating: new Queue('nom', { connection })")
    if (!name) throw new Error('Navbat nomi kerak')
    if (String(name).indexOf(':') >= 0) throw new Error('Queue name cannot contain :')
    emitterize(this)
    this.name = String(name)
    this.opts = opts || {}
    this.backend = backendFactory && backendFactory.__backend || 'redis'
    this.defaultJobOptions = this.opts.defaultJobOptions || {}
    Object.defineProperty(this, '_q', { value: Q(this.name) })
  }
  Queue.prototype.waitUntilReady = function () { return Promise.resolve() }
  Queue.prototype.add = function (name, data, opts) {
    var q = this._q
    opts = Object.assign({}, this.defaultJobOptions, opts || {})
    if (opts.repeat) return Promise.reject(new Error('BullMQ 6 da repeat opsiyasi olib tashlangan — queue.upsertJobScheduler(...) ishlating'))
    var id
    if (opts.jobId != null) {
      id = String(opts.jobId)
      if (/^\d+$/.test(id)) return Promise.reject(new Error('Custom Id cannot be integers'))
      if (id.indexOf(':') >= 0 && id.split(':').length !== 3) return Promise.reject(new Error('Custom Id cannot contain :'))
      var ex = q.jobs.get(id)
      if (ex) { emitQ(q, 'duplicated', { jobId: id }); return Promise.resolve(ex) }
    }
    if (opts.deduplication) {
      var did = String(opts.deduplication.id), dd = q.dedup.get(did)
      if (dd && (dd.until == null || Date.now() < dd.until) && q.jobs.has(dd.jobId)) {
        var existing = q.jobs.get(dd.jobId)
        if (dd.until != null || (existing._state !== 'completed' && existing._state !== 'failed')) {
          emitQ(q, 'deduplicated', { jobId: dd.jobId, deduplicationId: did })
          return Promise.resolve(existing)
        }
      }
    }
    if (id == null) id = String(++q.seq)
    var job = new Job(q, name, data, opts, id)
    q.jobs.set(id, job)
    if (opts.deduplication) {
      var ttl = opts.deduplication.ttl
      q.dedup.set(String(opts.deduplication.id), { jobId: id, until: ttl ? Date.now() + ttl : null })
    }
    emitQ(q, 'added', { jobId: id, name: name })
    if (opts.delay > 0) delayJob(job, opts.delay)
    else enqueue(job)
    kick(q)
    return Promise.resolve(job)
  }
  Queue.prototype.addBulk = function (list) {
    var self = this
    return Promise.all(list.map(function (j) { return self.add(j.name, j.data, j.opts) }))
  }
  Queue.prototype.getJob = function (id) { return Promise.resolve(this._q.jobs.get(String(id))) }
  function norm(types) {
    if (types == null) return null
    types = [].concat(types)
    var out = []
    types.forEach(function (t) { if (t === 'wait') t = 'waiting'; out.push(t); if (t === 'waiting') out.push('prioritized') })
    return out
  }
  Queue.prototype.getJobs = function (types, start, end, asc) {
    var ts = norm(types), list = []
    this._q.jobs.forEach(function (j) { if (!ts || ts.indexOf(j._state) >= 0) list.push(j) })
    list.sort(function (a, b) { return asc ? a.timestamp - b.timestamp || a._enq - b._enq : b.timestamp - a.timestamp || b._enq - a._enq })
    start = start || 0
    end = end == null || end < 0 ? list.length : end + 1
    return Promise.resolve(list.slice(start, end))
  }
  ;[['getWaiting', 'waiting'], ['getActive', 'active'], ['getDelayed', 'delayed'], ['getCompleted', 'completed'], ['getFailed', 'failed'], ['getPrioritized', 'prioritized']].forEach(function (p) {
    Queue.prototype[p[0]] = function (s, e) { return this.getJobs(p[1] === 'prioritized' ? ['prioritized'] : p[1] === 'waiting' ? ['waiting'] : [p[1]], s, e, true) }
  })
  Queue.prototype.getJobCounts = function () {
    var types = Array.prototype.slice.call(arguments)
    if (types.length === 1 && Array.isArray(types[0])) types = types[0]
    if (!types.length) types = ['active', 'completed', 'delayed', 'failed', 'prioritized', 'waiting', 'waiting-children']
    var out = {}
    types.forEach(function (t) { out[t] = 0 })
    this._q.jobs.forEach(function (j) { var s = j._state; if (s in out) out[s]++; else if (s === 'waiting' && 'wait' in out) out.wait++ })
    return Promise.resolve(out)
  }
  Queue.prototype.getJobCountByTypes = function () {
    return this.getJobCounts.apply(this, arguments).then(function (o) { return Object.keys(o).reduce(function (s, k) { return s + o[k] }, 0) })
  }
  Queue.prototype.count = function () { return this.getJobCountByTypes('waiting', 'prioritized', 'delayed') }
  Queue.prototype.pause = function () { this._q.paused = true; emitQ(this._q, 'paused', {}); return Promise.resolve() }
  Queue.prototype.resume = function () { this._q.paused = false; emitQ(this._q, 'resumed', {}); kick(this._q); return Promise.resolve() }
  Queue.prototype.isPaused = function () { return Promise.resolve(this._q.paused) }
  Queue.prototype.drain = function (delayed) {
    var q = this._q
    q.jobs.forEach(function (j, id) { if (j._state === 'waiting' || j._state === 'prioritized' || (delayed && j._state === 'delayed')) q.jobs.delete(id) })
    return Promise.resolve()
  }
  Queue.prototype.clean = function (grace, limit, type) {
    var q = this._q, now = Date.now(), out = []
    type = type || 'completed'
    q.jobs.forEach(function (j, id) {
      if (j._state === type && (!limit || out.length < limit) && now - (j.finishedOn || j.timestamp) >= grace) { q.jobs.delete(id); out.push(id) }
    })
    return Promise.resolve(out)
  }
  Queue.prototype.obliterate = function () {
    var q = this._q
    q.jobs.clear(); q.dedup.clear()
    q.schedulers.forEach(function (s) { clearInterval(s.timer) }); q.schedulers.clear()
    return Promise.resolve()
  }
  Queue.prototype.close = function () { return Promise.resolve() }
  Queue.prototype.upsertJobScheduler = function (id, repeat, template) {
    var q = this._q, self = this
    repeat = repeat || {}
    template = template || {}
    if (!repeat.every) return Promise.reject(new Error('O‘quv BullMQ’da faqat { every: ms } scheduler bor (cron pattern yo‘q)'))
    var old = q.schedulers.get(id)
    if (old) clearInterval(old.timer)
    var s = { key: id, id: id, every: repeat.every, name: template.name || id, template: template, iterations: 0 }
    var produce = function () {
      s.iterations++
      if (repeat.limit && s.iterations > repeat.limit) { clearInterval(s.timer); return Promise.resolve(null) }
      s.next = Date.now() + repeat.every
      return self.add(s.name, template.data, Object.assign({}, template.opts, { jobId: 'repeat:' + id + ':' + (++schedSeq) }))
    }
    q.schedulers.set(id, s)
    // upsert: mavjud scheduler yangilanadi, takroriy “birinchi” vazifa yaratilmaydi
    var first = old ? Promise.resolve(old.last || null) : produce()
    if (old) { s.iterations = old.iterations; s.last = old.last; s.next = Date.now() + repeat.every }
    first.then(function (j) { s.last = j })
    s.timer = setInterval(function () { produce().then(function (j) { s.last = j }) }, repeat.every)
    return first
  }
  Queue.prototype.removeJobScheduler = function (id) {
    var s = this._q.schedulers.get(id)
    if (!s) return Promise.resolve(false)
    clearInterval(s.timer); this._q.schedulers.delete(id)
    return Promise.resolve(true)
  }
  Queue.prototype.getJobScheduler = function (id) {
    var s = this._q.schedulers.get(id)
    return Promise.resolve(s ? { key: s.key, name: s.name, every: s.every, next: s.next, iterationCount: s.iterations } : undefined)
  }
  Queue.prototype.getJobSchedulers = function () {
    var out = []
    this._q.schedulers.forEach(function (s) { out.push({ key: s.key, name: s.name, every: s.every, next: s.next, iterationCount: s.iterations }) })
    return Promise.resolve(out)
  }

  /* --- Worker --- */
  function Worker(name, processor, opts, backendFactory) {
    if (!(this instanceof Worker)) throw new TypeError("Worker'ni new bilan yarating")
    if (typeof processor !== 'function') throw new Error('O‘quv BullMQ’da processor — async funksiya (fayl yo‘li bilan “sandboxed processor” yo‘q)')
    emitterize(this)
    this.name = String(name)
    this.opts = opts || {}
    this.processor = processor
    this.concurrency = this.opts.concurrency || 1
    this.closing = false
    this._active = 0
    this._paused = false
    this._running = this.opts.autorun !== false
    var q = Q(this.name)
    Object.defineProperty(this, '_q', { value: q })
    q.workers.push(this)
    if (this._running) kick(q)
  }
  Worker.prototype.waitUntilReady = function () { return Promise.resolve() }
  Worker.prototype.run = function () {
    var self = this
    this._running = true; kick(this._q)
    return new Promise(function (res) { self.once('closed', res) })
  }
  Worker.prototype.isRunning = function () { return this._running && !this.closing }
  Worker.prototype.isPaused = function () { return this._paused }
  Worker.prototype.pause = function (doNotWait) {
    var self = this
    this._paused = true
    this.emit('paused')
    if (doNotWait || this._active === 0) return Promise.resolve()
    return new Promise(function (res) { var t = setInterval(function () { if (self._active === 0) { clearInterval(t); res() } }, 5) })
  }
  Worker.prototype.resume = function () { this._paused = false; this.emit('resumed'); kick(this._q); return Promise.resolve() }
  Worker.prototype.close = function (force) {
    var self = this, q = this._q
    if (this._closeP) return this._closeP
    this.closing = true
    this._closeP = new Promise(function (res) {
      var finish = function () {
        q.workers = q.workers.filter(function (w) { return w !== self })
        self._running = false
        self.emit('closed')
        res()
      }
      if (self._active === 0 || force) finish()
      else self._closeRes = finish
    })
    return this._closeP
  }
  Worker.prototype.getNextJob = function () { return Promise.reject(new Error('O‘quv BullMQ’da getNextJob (qo‘lda olish) yo‘q')) }

  /* --- QueueEvents --- */
  function QueueEvents(name, opts, backendFactory) {
    if (!(this instanceof QueueEvents)) throw new TypeError("QueueEvents'ni new bilan yarating")
    emitterize(this)
    this.name = String(name)
    this.opts = opts || {}
    var q = Q(this.name)
    Object.defineProperty(this, '_q', { value: q })
    q.events.push(this)
  }
  QueueEvents.prototype.waitUntilReady = function () { return Promise.resolve() }
  QueueEvents.prototype.close = function () { var self = this; this._q.events = this._q.events.filter(function (e) { return e !== self }); return Promise.resolve() }

  /* --- backend’lar (BullMQ 6): o‘quv muhitda hammasi xotirada --- */
  function createRedisBackend() { return {} }
  createRedisBackend.__backend = 'redis'
  function createPostgresBackend() { return {} }
  createPostgresBackend.__backend = 'postgres'
  function withBackend(factory) {
    function Qb(name, opts) { return new Queue(name, opts, factory) }
    function Wb(name, p, opts) { return new Worker(name, p, opts, factory) }
    function Eb(name, opts) { return new QueueEvents(name, opts, factory) }
    return { Queue: Qb, Worker: Wb, QueueEvents: Eb }
  }

  var mod = {
    Queue: Queue, Worker: Worker, QueueEvents: QueueEvents, Job: Job,
    UnrecoverableError: UnrecoverableError, DelayedError: DelayedError,
    createRedisBackend: createRedisBackend, createPostgresBackend: createPostgresBackend, withBackend: withBackend,
    setDefaultBackendFactory: function () {}, runMigrations: function () { return Promise.resolve() },
  }
  mod.default = mod
  window.__mods = Object.assign(window.__mods || {}, { bullmq: mod })
  window.__bullQueues = queues
})()
