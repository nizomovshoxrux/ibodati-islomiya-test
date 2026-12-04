/* Runs inside the sandboxed iframe (classic script, opaque origin).
   Talks to the parent only through postMessage. */
(function () {
  var RID = window.__RID__
  function post(m) { m.rid = RID; parent.postMessage(m, '*') }

  /* ---------- value formatting (console) ---------- */
  function fmt(v, depth, seen) {
    depth = depth || 0; seen = seen || []
    var t = typeof v
    if (v === null) return 'null'
    if (v === undefined) return 'undefined'
    if (t === 'string') return depth ? "'" + v.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n') + "'" : v
    if (t === 'number' || t === 'boolean' || t === 'bigint') return String(v) + (t === 'bigint' ? 'n' : '')
    if (t === 'symbol') return v.toString()
    if (t === 'function') return v.name ? '[Function ' + v.name + ']' : '[Function]'
    if (seen.indexOf(v) !== -1) return '[Circular]'
    if (v instanceof Error) return v.name + ': ' + v.message
    if (v instanceof Date) return isNaN(v) ? 'Invalid Date' : v.toISOString()
    if (v instanceof RegExp) return String(v)
    if (typeof Element !== 'undefined' && v instanceof Element) return '<' + v.tagName.toLowerCase() + (v.id ? '#' + v.id : '') + '>'
    if (depth > 3) return Array.isArray(v) ? '[…]' : '{…}'
    seen = seen.concat([v])
    if (Array.isArray(v)) {
      var a = v.slice(0, 50).map(function (x) { return fmt(x, depth + 1, seen) })
      if (v.length > 50) a.push('… yana ' + (v.length - 50))
      var s = '[' + a.join(', ') + ']'
      return s.length > 90 && depth < 2 ? '[\n' + ind(depth + 1) + a.join(',\n' + ind(depth + 1)) + '\n' + ind(depth) + ']' : s
    }
    if (v instanceof Map) return 'Map(' + v.size + ') {' + Array.from(v).slice(0, 30).map(function (e) { return fmt(e[0], depth + 1, seen) + ' => ' + fmt(e[1], depth + 1, seen) }).join(', ') + '}'
    if (v instanceof Set) return 'Set(' + v.size + ') {' + Array.from(v).slice(0, 30).map(function (e) { return fmt(e, depth + 1, seen) }).join(', ') + '}'
    if (typeof Promise !== 'undefined' && v instanceof Promise) return 'Promise {…}'
    if (typeof Response !== 'undefined' && v instanceof Response) return 'Response { status: ' + v.status + ', ok: ' + v.ok + ' }'
    var keys = Object.keys(v)
    var name = v.constructor && v.constructor.name && v.constructor.name !== 'Object' ? v.constructor.name + ' ' : ''
    var parts = keys.slice(0, 40).map(function (k) { return (/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)) + ': ' + fmt(v[k], depth + 1, seen) })
    if (keys.length > 40) parts.push('…')
    var s2 = name + '{ ' + parts.join(', ') + ' }'
    if (!parts.length) return name + '{}'
    return s2.length > 90 && depth < 2 ? name + '{\n' + ind(depth + 1) + parts.join(',\n' + ind(depth + 1)) + '\n' + ind(depth) + '}' : s2
  }
  function ind(n) { return new Array(n + 1).join('  ') }
  function kind(v) {
    if (v === null || v === undefined) return 'nil'
    var t = typeof v
    if (t === 'string') return 'str'
    if (t === 'number' || t === 'bigint') return 'num'
    if (t === 'boolean') return 'bool'
    if (v instanceof Error) return 'err'
    return 'obj'
  }
  var counts = {}
  ;['log', 'info', 'warn', 'error', 'debug', 'table'].forEach(function (lvl) {
    console[lvl] = function () {
      var args = Array.prototype.slice.call(arguments)
      if (typeof args[0] === 'string' && /%[sdoOi]/.test(args[0])) {
        var i = 1
        args[0] = args[0].replace(/%[sdoOi]/g, function () { return i < args.length ? fmt(args[i++]) : '' })
        args = [args[0]].concat(args.slice(i))
      }
      post({ type: 'log', level: lvl === 'table' ? 'log' : lvl, parts: args.map(function (a) { return { k: kind(a), s: fmt(a) } }) })
    }
  })
  window.alert = function (m) { console.warn('alert: ' + m) }
  window.confirm = function (m) { console.warn('confirm: ' + m); return true }
  window.prompt = function (m) { console.warn('prompt: ' + m); return null }
  console.count = function (l) { l = l || 'default'; counts[l] = (counts[l] || 0) + 1; console.log(l + ': ' + counts[l]) }
  console.clear = function () { post({ type: 'clear' }) }

  /* ---------- sample data ---------- */
  window.tasks = [
    { id: 't1', title: 'Dizayn', status: 'done', priority: 2, estimate: 3, assigneeId: 'u1', dueDate: '2026-11-28', labels: ['ui'], version: 1 },
    { id: 't2', title: 'API', status: 'in_progress', priority: 1, estimate: 5, assigneeId: 'u2', dueDate: '2026-12-05', labels: ['api'], version: 1 },
    { id: 't3', title: 'Testlar', status: 'todo', priority: 3, estimate: 2, assigneeId: null, dueDate: null, labels: [], version: 1 },
    { id: 't4', title: 'Deploy', status: 'todo', priority: 1, estimate: 1, assigneeId: 'u1', dueDate: '2026-11-30', labels: ['ops', 'api'], version: 1 },
  ]
  window.users = [
    { id: 'u1', name: 'Ali Valiyev', role: 'owner' },
    { id: 'u2', name: 'Malika Karimova', role: 'member' },
  ]
  window.sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms) }) }

  /* ---------- in-memory localStorage (sandbox has no real storage) ---------- */
  var mem = {}
  var memStorage = {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null },
    setItem: function (k, v) { mem[k] = String(v) },
    removeItem: function (k) { delete mem[k] },
    clear: function () { mem = {} },
    key: function (i) { return Object.keys(mem)[i] || null },
    get length() { return Object.keys(mem).length },
  }
  try { Object.defineProperty(window, 'localStorage', { value: memStorage, configurable: true }) } catch (e) {}
  try { Object.defineProperty(window, 'sessionStorage', { value: memStorage, configurable: true }) } catch (e) {}

  /* ---------- mock API behind fetch ---------- */
  var db = JSON.parse(JSON.stringify(window.tasks))
  var realFetch = window.fetch
  window.fetch = function (input, init) {
    init = init || {}
    var url = typeof input === 'string' ? input : (input && input.url) || String(input)
    var u
    try { u = new URL(url, 'https://app.uz') } catch (e) { return Promise.reject(new TypeError('Failed to fetch: noto‘g‘ri URL ' + url)) }
    var method = (init.method || 'GET').toUpperCase()
    var signal = init.signal
    return new Promise(function (resolve, reject) {
      if (signal && signal.aborted) return reject(signal.reason || new DOMException('Aborted', 'AbortError'))
      var delay = u.pathname === '/api/slow' ? 1500 : 120
      var timer = realST(function () {
        try { resolve(route(u, method, init)) } catch (e) { reject(e) }
      }, delay)
      if (signal) signal.addEventListener('abort', function () { realCT(timer); reject(signal.reason || new DOMException('This operation was aborted', 'AbortError')) })
    })
  }
  function json(data, status) { return new Response(data === null ? null : JSON.stringify(data), { status: status || 200, headers: { 'content-type': 'application/json' } }) }
  function route(u, method, init) {
    var p = u.pathname, m, body = null
    if (u.hostname !== 'app.uz') throw new TypeError('Failed to fetch (sandbox’da faqat app.uz soxta API’si bor)')
    if (init.body != null) {
      var ct = new Headers(init.headers || {}).get('content-type') || ''
      if (ct.indexOf('application/json') === -1) return json({ message: 'Content-Type: application/json kerak' }, 415)
      try { body = JSON.parse(typeof init.body === 'string' ? init.body : String(init.body)) } catch (e) { return json({ message: 'Body JSON emas (JSON.stringify unutildimi?)' }, 400) }
    }
    if (p === '/api/tasks' && method === 'GET') {
      var st = u.searchParams.get('status'), q = (u.searchParams.get('q') || '').toLowerCase()
      return json(db.filter(function (t) { return (!st || t.status === st) && (!q || t.title.toLowerCase().indexOf(q) !== -1) }))
    }
    if (p === '/api/tasks' && method === 'POST') {
      if (!body || !body.title) return json({ message: 'Validatsiya xatosi', errors: { title: 'Sarlavha majburiy' } }, 422)
      var t = Object.assign({ id: 't' + (db.length + 1), status: 'todo', priority: 2, version: 1, labels: [] }, body)
      db.push(t); return json(t, 201)
    }
    if ((m = p.match(/^\/api\/tasks\/([\w-]+)$/))) {
      var i = db.findIndex(function (t) { return t.id === m[1] })
      if (i < 0) return json({ message: 'Vazifa topilmadi' }, 404)
      if (method === 'GET') return json(db[i])
      if (method === 'PATCH') {
        if (body && body.version !== undefined && body.version !== db[i].version) return json({ message: 'Versiya eskirgan' }, 409)
        db[i] = Object.assign({}, db[i], body, { version: db[i].version + 1 }); return json(db[i])
      }
      if (method === 'DELETE') { db.splice(i, 1); return json(null, 204) }
    }
    if (p === '/api/form' && method === 'POST') {
      var tt = String((body && body.title) || '').trim().toLowerCase()
      if (tt === 'band') return json({ message: 'Validatsiya xatosi', errors: { title: 'Bu nom band', dueDate: 'O‘tgan sana' } }, 422)
      if (tt === 'xato') return json({ message: 'Ichki xato' }, 500)
      return json(Object.assign({ id: 'f1' }, body), 201)
    }
    if (p === '/api/users') return json(window.users)
    if (p === '/api/me') return json(window.users[0])
    if (p === '/api/notifications') return json([{ id: 'n1', text: 'Sizga yangi vazifa biriktirildi' }])
    if (p === '/api/stats') return json({ done: 1, open: 3 })
    if (p === '/api/error') return json({ message: 'Ichki xato' }, 500)
    if (p === '/api/slow') return json({ ok: true })
    return json({ message: 'Topilmadi: ' + p }, 404)
  }
  window.ApiError = class ApiError extends Error {
    constructor(message, status, data) { super(message); this.name = 'ApiError'; this.status = status; this.data = data }
    static async fromResponse(res) {
      var b = null
      try { b = await res.json() } catch (e) {}
      return new ApiError((b && b.message) || ('HTTP ' + res.status), res.status, b)
    }
  }

  /* ---------- expect / test / vi ---------- */
  function eq(a, b, strict) {
    if (Object.is(a, b)) return true
    if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false
    if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime()
    if (Array.isArray(a) !== Array.isArray(b)) return false
    if (a instanceof Map && b instanceof Map) return a.size === b.size && Array.from(a).every(function (e) { return b.has(e[0]) && eq(e[1], b.get(e[0]), strict) })
    if (a instanceof Set && b instanceof Set) return a.size === b.size && Array.from(a).every(function (x) { return b.has(x) })
    var ka = Object.keys(a).filter(function (k) { return strict || a[k] !== undefined })
    var kb = Object.keys(b).filter(function (k) { return strict || b[k] !== undefined })
    if (ka.length !== kb.length) return false
    return ka.every(function (k) { return Object.prototype.hasOwnProperty.call(b, k) && eq(a[k], b[k], strict) })
  }
  function partial(a, b) {
    if (typeof b !== 'object' || b === null) return eq(a, b)
    if (b.__asym) return b.check(a)
    if (typeof a !== 'object' || a === null) return false
    if (Array.isArray(b)) return Array.isArray(a) && a.length === b.length && b.every(function (x, i) { return partial(a[i], x) })
    return Object.keys(b).every(function (k) { return partial(a[k], b[k]) })
  }
  function deepWithAsym(a, b) {
    if (b && b.__asym) return b.check(a)
    if (typeof b === 'object' && b && typeof a === 'object' && a) {
      if (Array.isArray(b)) return Array.isArray(a) && a.length === b.length && b.every(function (x, i) { return deepWithAsym(a[i], x) })
      var kb = Object.keys(b), ka = Object.keys(a).filter(function (k) { return a[k] !== undefined })
      if (kb.length !== ka.length) return false
      return kb.every(function (k) { return deepWithAsym(a[k], b[k]) })
    }
    return eq(a, b)
  }
  function AssertionError(msg) { var e = new Error(msg); e.name = 'AssertionError'; return e }
  function make(actual, neg, mode) {
    var api = {}
    function check(pass, msg) {
      if (neg ? pass : !pass) throw AssertionError((neg ? 'Kutilmagan: ' : '') + msg)
    }
    var M = {
      toBe: function (e) { check(Object.is(actual, e), 'kutilgan ' + fmt(e, 1) + ', olindi ' + fmt(actual, 1)) },
      toEqual: function (e) { check(deepWithAsym(actual, e), 'kutilgan ' + fmt(e, 1) + ', olindi ' + fmt(actual, 1)) },
      toStrictEqual: function (e) { check(eq(actual, e, true), 'kutilgan ' + fmt(e, 1) + ', olindi ' + fmt(actual, 1)) },
      toMatchObject: function (e) { check(partial(actual, e), fmt(actual, 1) + ' ichida ' + fmt(e, 1) + ' yo‘q') },
      toContain: function (e) { check(actual != null && actual.indexOf ? actual.indexOf(e) !== -1 : Array.from(actual || []).indexOf(e) !== -1, fmt(actual, 1) + ' ichida ' + fmt(e, 1) + ' yo‘q') },
      toContainEqual: function (e) { check(Array.from(actual || []).some(function (x) { return eq(x, e) }), fmt(actual, 1) + ' ichida ' + fmt(e, 1) + ' yo‘q') },
      toHaveLength: function (n) { check(actual != null && actual.length === n, 'uzunlik ' + n + ' kutilgan, olindi ' + (actual && actual.length)) },
      toHaveProperty: function (k) { check(actual != null && k in Object(actual), 'xususiyat yo‘q: ' + k) },
      toBeTruthy: function () { check(!!actual, fmt(actual, 1) + ' truthy emas') },
      toBeFalsy: function () { check(!actual, fmt(actual, 1) + ' falsy emas') },
      toBeNull: function () { check(actual === null, 'null kutilgan, olindi ' + fmt(actual, 1)) },
      toBeUndefined: function () { check(actual === undefined, 'undefined kutilgan, olindi ' + fmt(actual, 1)) },
      toBeDefined: function () { check(actual !== undefined, 'qiymat undefined') },
      toBeNaN: function () { check(Number.isNaN(actual), fmt(actual, 1) + ' NaN emas') },
      toBeGreaterThan: function (n) { check(actual > n, fmt(actual, 1) + ' > ' + n + ' emas') },
      toBeGreaterThanOrEqual: function (n) { check(actual >= n, fmt(actual, 1) + ' >= ' + n + ' emas') },
      toBeLessThan: function (n) { check(actual < n, fmt(actual, 1) + ' < ' + n + ' emas') },
      toBeLessThanOrEqual: function (n) { check(actual <= n, fmt(actual, 1) + ' <= ' + n + ' emas') },
      toBeCloseTo: function (n, d) { d = d === undefined ? 2 : d; check(Math.abs(actual - n) < Math.pow(10, -d) / 2, fmt(actual, 1) + ' ≈ ' + n + ' emas') },
      toBeInstanceOf: function (C) { check(actual instanceof C, 'tipi ' + (C && C.name) + ' emas') },
      toMatch: function (re) { check(typeof actual === 'string' && (re instanceof RegExp ? re.test(actual) : actual.indexOf(re) !== -1), fmt(actual, 1) + ' mos emas: ' + re) },
      toThrow: function (m) {
        var threw = false, err
        if (typeof actual !== 'function') { threw = actual !== undefined; err = actual }
        else { try { actual() } catch (e) { threw = true; err = e } }
        var ok = threw && (m === undefined || (m instanceof RegExp ? m.test(err && err.message) : String(err && err.message).indexOf(m) !== -1))
        check(ok, threw ? 'xato xabari mos emas: ' + (err && err.message) : 'xato tashlanmadi')
      },
      toHaveBeenCalled: function () { check(actual && actual.mock && actual.mock.calls.length > 0, 'funksiya chaqirilmadi') },
      toHaveBeenCalledTimes: function (n) { check(actual && actual.mock && actual.mock.calls.length === n, n + ' marta kutilgan, ' + (actual && actual.mock ? actual.mock.calls.length : '?') + ' marta chaqirildi') },
      toHaveBeenCalledWith: function () { var args = Array.prototype.slice.call(arguments); check(actual && actual.mock && actual.mock.calls.some(function (c) { return deepWithAsym(c, args) }), fmt(args, 1) + ' bilan chaqirilmadi') },
    }
    Object.keys(M).forEach(function (k) {
      api[k] = function () {
        var args = arguments
        if (mode === 'resolves' || mode === 'rejects') {
          return Promise.resolve(actual).then(function (v) {
            if (mode === 'rejects') throw AssertionError('Promise reject bo‘lmadi')
            return make(v, neg)[k].apply(null, args)
          }, function (e) {
            if (mode === 'resolves') throw AssertionError('Promise reject bo‘ldi: ' + (e && e.message))
            return make(e, neg)[k].apply(null, args)
          })
        }
        return M[k].apply(null, args)
      }
    })
    return api
  }
  window.expect = function (actual) {
    var e = make(actual, false)
    e.not = make(actual, true)
    e.resolves = make(actual, false, 'resolves')
    e.rejects = make(actual, false, 'rejects')
    return e
  }
  window.expect.any = function (C) { return { __asym: true, check: function (v) { return v != null && (Object(v) instanceof C || (C === String && typeof v === 'string') || (C === Number && typeof v === 'number')) } } }
  window.expect.objectContaining = function (o) { return { __asym: true, check: function (v) { return partial(v, o) } } }
  window.expect.stringContaining = function (s) { return { __asym: true, check: function (v) { return typeof v === 'string' && v.indexOf(s) !== -1 } } }

  var registered = []
  window.test = window.it = function (name, fn) { registered.push({ name: name, fn: fn }) }
  window.test.each = window.it.each = function (rows) {
    return function (name, fn) {
      rows.forEach(function (row, i) {
        var args = Array.isArray(row) ? row : [row]
        var title = String(name).replace(/\$(\w+)/g, function (_, k) { return row && typeof row === 'object' && !Array.isArray(row) ? fmt(row[k], 1) : '$' + k })
        var j = 0
        title = title.replace(/%[sdi]/g, function () { return fmt(args[j++], 1) })
        registered.push({ name: title + (title === name ? ' #' + (i + 1) : ''), fn: function () { return fn.apply(null, args) } })
      })
    }
  }
  window.describe = function (name, fn) { fn() }
  var hooks = { beforeEach: [], afterEach: [] }
  window.beforeEach = function (fn) { hooks.beforeEach.push(fn) }
  window.afterEach = function (fn) { hooks.afterEach.push(fn) }

  /* fake timers */
  var realST = window.setTimeout, realCT = window.clearTimeout, realSI = window.setInterval, realCI = window.clearInterval, realNow = Date.now
  var fake = null
  window.vi = {
    fn: function (impl) {
      var queue = [], ret, hasRet = false
      var f = function () {
        var args = Array.prototype.slice.call(arguments)
        f.mock.calls.push(args)
        if (queue.length) { var q = queue.shift(); return q() }
        if (hasRet) return ret()
        return impl ? impl.apply(this, args) : undefined
      }
      f.mock = { calls: [] }
      f.mockReturnValue = function (v) { hasRet = true; ret = function () { return v }; return f }
      f.mockReturnValueOnce = function (v) { queue.push(function () { return v }); return f }
      f.mockResolvedValue = function (v) { hasRet = true; ret = function () { return Promise.resolve(v) }; return f }
      f.mockResolvedValueOnce = function (v) { queue.push(function () { return Promise.resolve(v) }); return f }
      f.mockRejectedValue = function (v) { hasRet = true; ret = function () { return Promise.reject(v) }; return f }
      f.mockImplementation = function (fn) { impl = fn; return f }
      f.mockClear = function () { f.mock.calls = []; return f }
      return f
    },
    spyOn: function (obj, key) {
      var orig = obj[key]
      var s = window.vi.fn(function () { return orig.apply(this, arguments) })
      s.mockRestore = function () { obj[key] = orig }
      obj[key] = s
      return s
    },
    useFakeTimers: function () {
      fake = { now: realNow(), id: 0, timers: [] }
      window.setTimeout = function (fn, ms) { var id = ++fake.id; fake.timers.push({ id: id, at: fake.now + (ms || 0), fn: fn }); return id }
      window.clearTimeout = function (id) { fake.timers = fake.timers.filter(function (t) { return t.id !== id }) }
      window.setInterval = function (fn, ms) { var id = ++fake.id; fake.timers.push({ id: id, at: fake.now + ms, fn: fn, every: ms }); return id }
      window.clearInterval = window.clearTimeout
      Date.now = function () { return fake.now }
    },
    advanceTimersByTime: function (ms) {
      var end = fake.now + ms
      for (;;) {
        fake.timers.sort(function (a, b) { return a.at - b.at })
        var t = fake.timers[0]
        if (!t || t.at > end) break
        fake.now = t.at
        if (t.every) t.at += t.every; else fake.timers.shift()
        t.fn()
      }
      fake.now = end
    },
    runAllTimers: function () { var n = 0; while (fake.timers.length && n++ < 1000) window.vi.advanceTimersByTime(fake.timers[0].at - fake.now) },
    advanceTimersByTimeAsync: async function (ms) {
      var end = fake.now + ms
      for (;;) {
        await new Promise(function (r) { realST(r, 0) })
        fake.timers.sort(function (a, b) { return a.at - b.at })
        var t = fake.timers[0]
        if (!t || t.at > end) break
        fake.now = t.at
        if (t.every) t.at += t.every; else fake.timers.shift()
        t.fn()
      }
      fake.now = end
      await new Promise(function (r) { realST(r, 0) })
    },
    waitFor: function (cb, opts) {
      opts = typeof opts === 'number' ? { timeout: opts } : (opts || {})
      var timeout = opts.timeout || 1000, interval = opts.interval || 20, t0 = realNow()
      return new Promise(function (res, rej) {
        (function attempt() {
          Promise.resolve().then(cb).then(res, function (e) {
            if (realNow() - t0 >= timeout) rej(e)
            else realST(attempt, interval)
          })
        })()
      })
    },
    setSystemTime: function (d) { if (fake) fake.now = new Date(d).getTime() },
    useRealTimers: function () {
      window.setTimeout = realST; window.clearTimeout = realCT; window.setInterval = realSI; window.clearInterval = realCI; Date.now = realNow; fake = null
    },
  }
  window.__tick = function (ms) { return new Promise(function (r) { realST(r, ms || 0) }) }
  window.__runTests = async function () {
    var list = registered.slice(); registered = []
    var passed = 0
    for (var i = 0; i < list.length; i++) {
      var t = list[i], t0 = performance.now()
      try {
        for (var h = 0; h < hooks.beforeEach.length; h++) await hooks.beforeEach[h]()
        await Promise.race([Promise.resolve().then(t.fn), new Promise(function (_, rej) { realST(function () { rej(new Error('Test 4 soniyada tugamadi')) }, 4000) })])
        for (var h2 = 0; h2 < hooks.afterEach.length; h2++) await hooks.afterEach[h2]()
        passed++
        post({ type: 'test', name: t.name, ok: true, ms: Math.round(performance.now() - t0) })
      } catch (e) {
        if (fake) window.vi.useRealTimers()
        post({ type: 'test', name: t.name, ok: false, error: (e && e.message) || String(e) })
      }
    }
    return { total: list.length, passed: passed }
  }

  window.addEventListener('error', function (e) {
    var msg = (e.error && e.error.name ? e.error.name + ': ' : '') + ((e.error && e.error.message) || e.message || '')
    msg = msg.replace(/Failed to execute '\w+' on '\w+': /, '').replace(/^Uncaught /, '')
    var own = /kod\.js/.test(e.filename || '') || /SyntaxError/.test(msg)
    post({ type: 'error', message: msg, line: own ? e.lineno : 0 })
  })
  window.addEventListener('unhandledrejection', function (e) {
    var r = e.reason
    post({ type: 'error', message: 'Ushlanmagan Promise xatosi: ' + (r && r.message ? (r.name ? r.name + ': ' : '') + r.message : fmt(r)) })
  })

  /* ---------- loop guard ---------- */
  var gN = 0, gBurst = 0
  window.__g = function () {
    if ((++gN & 0x3fff) !== 0) return
    var now = performance.now()
    if (!gBurst) { gBurst = now; Promise.resolve().then(function () { gBurst = 0 }) }
    else if (now - gBurst > 2500) { gBurst = 0; throw new RangeError('Sikl 2,5 soniyadan ko‘p ishladi — cheksiz sikl bo‘lishi mumkin, to‘xtatildi') }
  }

  /* ---------- Vue test helpers (mount) ---------- */
  function wrap(el, extra) {
    if (!el) return missing('?')
    var w = {
      element: el, el: el,
      exists: function () { return true },
      html: function () { return el.outerHTML },
      text: function () { return (el.textContent || '').replace(/\s+/g, ' ').trim() },
      find: function (sel) { var e = el.querySelector(sel); return e ? wrap(e) : missing(sel) },
      findAll: function (sel) { return Array.prototype.map.call(el.querySelectorAll(sel), function (e) { return wrap(e) }) },
      attributes: function (n) {
        if (n) return el.getAttribute(n) === null ? undefined : el.getAttribute(n)
        var o = {}; Array.prototype.forEach.call(el.attributes, function (a) { o[a.name] = a.value }); return o
      },
      classes: function (n) { return n ? el.classList.contains(n) : Array.prototype.slice.call(el.classList) },
      isDisabled: function () { return el.disabled === true || el.getAttribute('aria-disabled') === 'true' },
      isVisible: function () { return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length) },
      trigger: function (type, init) {
        if (!(el.disabled && /^(click|mousedown|mouseup)$/.test(type))) {
          var C = /^key/.test(type) ? KeyboardEvent : /^(click|dblclick|mouse)/.test(type) ? MouseEvent : Event
          el.dispatchEvent(new C(type, Object.assign({ bubbles: true, cancelable: true }, init || {})))
        }
        return window.Vue ? Vue.nextTick() : Promise.resolve()
      },
      setValue: function (v) {
        var ev = 'input'
        if (el.type === 'checkbox' || el.type === 'radio') { el.checked = !!v; ev = 'change' }
        else if (el.tagName === 'SELECT') { el.value = v; ev = 'change' }
        else el.value = v
        el.dispatchEvent(new Event(ev, { bubbles: true }))
        return window.Vue ? Vue.nextTick() : Promise.resolve()
      },
    }
    return Object.assign(w, extra || {})
  }
  function missing(sel) {
    var fail = function () { throw AssertionError('Element topilmadi: ' + sel) }
    return { exists: function () { return false }, text: fail, html: fail, find: fail, findAll: function () { return [] }, attributes: fail, classes: fail, trigger: fail, setValue: fail, isDisabled: fail, isVisible: function () { return false } }
  }
  window.mount = function (C, opts) {
    opts = opts || {}
    if (!window.Vue) throw new Error('mount() faqat Vue mashqlarida')
    var el = document.createElement('div')
    document.getElementById('__tests') && document.getElementById('__tests').appendChild(el)
    var emitted = {}
    var props = Vue.reactive(Object.assign({}, opts.props || {}))
    var Root = {
      render: function () {
        var p = Object.assign({}, props)
        var on = (opts.on || []).slice()
        if ('modelValue' in props && on.indexOf('update:modelValue') === -1) on.push('update:modelValue')
        on.forEach(function (ev) {
          var key = 'on' + ev.charAt(0).toUpperCase() + ev.slice(1)
          p[key] = function () {
            var a = Array.prototype.slice.call(arguments)
            ;(emitted[ev] = emitted[ev] || []).push(a)
            if (ev === 'update:modelValue') props.modelValue = a[0]
          }
        })
        return Vue.h(C, p, opts.slots)
      },
    }
    var app = Vue.createApp(Root)
    var files = window.__files || {}
    Object.keys(files).forEach(function (n) { app.component(n, files[n]) })
    app.config.warnHandler = function (msg) { console.warn('[Vue] ' + msg) }
    app.mount(el)
    return wrap(el, {
      emitted: function () { return emitted },
      props: props,
      setProps: function (o) { Object.assign(props, o); return Vue.nextTick() },
      unmount: function () { app.unmount(); el.remove() },
    })
  }
  /* ---------- PostgreSQL ko‘prigi: db.query() → host → PGlite worker (node-postgres’ga o‘xshash) ---------- */
  var dbSeq = 0, dbWait = {}
  window.addEventListener('message', function (e) {
    var d = e.data
    if (e.source !== parent || !d || d.type !== 'dbres' || d.rid !== RID) return
    var w = dbWait[d.id]
    if (!w) return
    delete dbWait[d.id]
    if (d.ok) return w.res(d.result)
    var err = new Error((d.error && d.error.message) || 'Baza xatosi')
    err.name = 'DatabaseError'
    ;['code', 'detail', 'hint', 'constraint', 'table', 'column'].forEach(function (k) { if (d.error && d.error[k] != null) err[k] = d.error[k] })
    w.rej(err)
  })
  function dbCall(op, sql, params) {
    if (typeof sql !== 'string') return Promise.reject(new TypeError('db.' + op + '(): birinchi argument SQL matni bo‘lishi kerak'))
    if (params != null && !Array.isArray(params)) return Promise.reject(new TypeError('db.query(): parametrlar massiv bo‘lishi kerak — [$1, $2, …]'))
    return new Promise(function (res, rej) {
      var id = ++dbSeq
      dbWait[id] = { res: res, rej: rej }
      try { post({ type: 'db', id: id, op: op, sql: sql, params: params || [] }) } catch (e) { delete dbWait[id]; rej(new TypeError('Parametrni bazaga yuborib bo‘lmaydi: ' + e.message)) }
    })
  }
  window.db = {
    query: function (sql, params) { return dbCall('query', sql, params) },
    exec: function (sql) { return dbCall('exec', sql) },
    transaction: async function (fn) {
      await dbCall('query', 'BEGIN')
      try { var r = await fn(window.db); await dbCall('query', 'COMMIT'); return r } catch (e) { try { await dbCall('query', 'ROLLBACK') } catch (_) { /* */ } throw e }
    },
  }

  // testlar uchun: so‘rov aynan shu SQLSTATE bilan rad etilishi kerak (23505, 23514, …)
  window.expectSqlError = async function (sql, code, params) {
    var err = null
    try { await window.db.query(sql, params) } catch (e) { err = e }
    if (!err) throw AssertionError('Baza bu so‘rovni rad etishi kerak edi (' + code + '), lekin qabul qildi: ' + sql)
    if (code && err.code !== code) throw AssertionError('Kutilgan xato kodi ' + code + ', olindi ' + (err.code || '—') + ': ' + err.message)
    return err
  }

  // testlar uchun: so‘rov rejasi tugunlari — [{ type: 'Index Scan', index: 'tasks_x_idx', relation: 'tasks' }, …]
  window.planNodes = async function (sql, params) {
    var r = await window.db.query('EXPLAIN (FORMAT JSON) ' + sql, params)
    var raw = r.rows[0] && r.rows[0]['QUERY PLAN']
    if (typeof raw === 'string') raw = JSON.parse(raw)
    var out = []
    ;(function walk(n) {
      if (!n) return
      out.push({ type: n['Node Type'], index: n['Index Name'] || null, relation: n['Relation Name'] || null })
      ;(n.Plans || []).forEach(walk)
    })(raw && raw[0] && raw[0].Plan)
    return out
  }

  window.__realST = realST
  window.__mod = function (name) { var m = (window.__mods || {})[name]; if (!m) throw new Error("Sandbox’da '" + name + "' moduli yo‘q"); return m }
  window.__post = post
  window.__fmt = fmt
  post({ type: 'ready' })
})()
