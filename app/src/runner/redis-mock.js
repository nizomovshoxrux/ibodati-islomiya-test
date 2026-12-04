/* O‘quv Redis (sandbox, classic script): node-redis (`redis` paketi) API’sining asosiy qismi.
   Haqiqiy server yo‘q — ma’lumot shu ishga tushirish davomida xotirada; TTL Date.now() bo‘yicha
   (vi.useFakeTimers() bilan vaqtni “siljitish” mumkin). Barcha klientlar bitta “server”ni ko‘radi. */
(function () {
  var store = new Map()          // key -> { t: 'string'|'hash'|'set'|'zset'|'list', v, exp }
  var channels = {}              // pub/sub
  var stats = { commands: 0, by: {} }

  function now() { return Date.now() }
  function alive(key) {
    var e = store.get(key)
    if (!e) return null
    if (e.exp != null && e.exp <= now()) { store.delete(key); return null }
    return e
  }
  function wrongType() { var er = new Error('WRONGTYPE Operation against a key holding the wrong kind of value'); er.name = 'ReplyError'; return er }
  function get(key, t, create) {
    var e = alive(key)
    if (e && e.t !== t) throw wrongType()
    if (!e && create) { e = { t: t, v: t === 'hash' ? new Map() : t === 'set' ? new Set() : t === 'zset' ? new Map() : t === 'list' ? [] : null, exp: null }; store.set(key, e) }
    return e
  }
  function str(v) {
    if (v === undefined || v === null) throw new TypeError('Redis qiymati undefined/null bo‘lishi mumkin emas (satr yoki son bering)')
    if (typeof v === 'object') throw new TypeError('Redis’ga obyekt emas, satr yoziladi — JSON.stringify(...) unutildimi?')
    return String(v)
  }
  function num(v, name) {
    var n = Number(v)
    if (!isFinite(n) || String(v).trim() === '') { var er = new Error('ERR value is not an integer or out of range'); er.name = 'ReplyError'; throw er }
    return n
  }
  function intVal(e) {
    if (!e) return 0
    if (!/^-?\d+$/.test(e.v)) { var er = new Error('ERR value is not an integer or out of range'); er.name = 'ReplyError'; throw er }
    return parseInt(e.v, 10)
  }
  function glob(p) {
    return new RegExp('^' + p.replace(/[.+^${}()|\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$')
  }
  function flat(args) { var out = []; Array.prototype.forEach.call(args, function (a) { if (Array.isArray(a)) out.push.apply(out, a); else out.push(a) }); return out }
  function zsorted(z) { return Array.from(z, function (x) { return { value: x[0], score: x[1] } }).sort(function (a, b) { return a.score - b.score || (a.value < b.value ? -1 : a.value > b.value ? 1 : 0) }) }
  function bound(x, isMin) {
    if (x === '-inf' || x === -Infinity) return { v: -Infinity, ex: false }
    if (x === '+inf' || x === 'inf' || x === Infinity) return { v: Infinity, ex: false }
    if (typeof x === 'string' && x[0] === '(') return { v: Number(x.slice(1)), ex: true }
    return { v: Number(x), ex: false }
  }
  function inRange(s, min, max) { return (min.ex ? s > min.v : s >= min.v) && (max.ex ? s < max.v : s <= max.v) }
  function slice(arr, start, stop) {
    var n = arr.length
    start = start < 0 ? Math.max(0, n + start) : start
    stop = stop < 0 ? n + stop : Math.min(stop, n - 1)
    return start > stop ? [] : arr.slice(start, stop + 1)
  }

  var C = {
    ping: function () { return 'PONG' },
    /* strings */
    get: function (k) { var e = get(k, 'string'); return e ? e.v : null },
    set: function (k, v, o) {
      o = o || {}
      var e = alive(k)
      if (o.NX && e) return null
      if (o.XX && !e) return null
      var old = o.GET ? (e ? (e.t === 'string' ? e.v : (function () { throw wrongType() })()) : null) : undefined
      var exp = o.EX != null ? now() + num(o.EX) * 1000 : o.PX != null ? now() + num(o.PX) : o.EXAT != null ? num(o.EXAT) * 1000 : o.PXAT != null ? num(o.PXAT) : (o.KEEPTTL && e ? e.exp : null)
      store.set(k, { t: 'string', v: str(v), exp: exp })
      return o.GET ? old : 'OK'
    },
    setEx: function (k, sec, v) { return C.set(k, v, { EX: sec }) },
    getDel: function (k) { var v = C.get(k); store.delete(k); return v },
    mGet: function () { return flat(arguments).map(function (k) { return C.get(k) }) },
    incrBy: function (k, by) { var e = get(k, 'string'); var n = intVal(e) + num(by); if (e) e.v = String(n); else store.set(k, { t: 'string', v: String(n), exp: null }); return n },
    incr: function (k) { return C.incrBy(k, 1) },
    decr: function (k) { return C.incrBy(k, -1) },
    decrBy: function (k, by) { return C.incrBy(k, -num(by)) },
    incrByFloat: function (k, by) { var e = get(k, 'string'); var n = (e ? Number(e.v) : 0) + Number(by); if (e) e.v = String(n); else store.set(k, { t: 'string', v: String(n), exp: null }); return String(n) },
    /* keys */
    del: function () { var n = 0; flat(arguments).forEach(function (k) { if (alive(k)) { store.delete(k); n++ } }); return n },
    unlink: function () { return C.del.apply(null, arguments) },
    exists: function () { return flat(arguments).filter(function (k) { return !!alive(k) }).length },
    expire: function (k, sec, mode) {
      var e = alive(k); if (!e) return 0
      var at = now() + num(sec) * 1000
      if (mode === 'NX' && e.exp != null) return 0
      if (mode === 'XX' && e.exp == null) return 0
      if (mode === 'GT' && (e.exp == null || at <= e.exp)) return 0
      if (mode === 'LT' && e.exp != null && at >= e.exp) return 0
      e.exp = at; return 1
    },
    pExpire: function (k, ms) { var e = alive(k); if (!e) return 0; e.exp = now() + num(ms); return 1 },
    persist: function (k) { var e = alive(k); if (!e || e.exp == null) return 0; e.exp = null; return 1 },
    ttl: function (k) { var e = alive(k); if (!e) return -2; if (e.exp == null) return -1; return Math.ceil((e.exp - now()) / 1000) },
    pTTL: function (k) { var e = alive(k); if (!e) return -2; if (e.exp == null) return -1; return e.exp - now() },
    type: function (k) { var e = alive(k); return e ? e.t : 'none' },
    keys: function (p) { var re = glob(p || '*'); return Array.from(store.keys()).filter(function (k) { return alive(k) && re.test(k) }) },
    dbSize: function () { return C.keys('*').length },
    flushAll: function () { store.clear(); return 'OK' },
    flushDb: function () { store.clear(); return 'OK' },
    /* hashes */
    hSet: function (k, f, v) {
      var e = get(k, 'hash', true), n = 0
      var obj = typeof f === 'object' && f !== null ? f : (function () { var o = {}; o[f] = v; return o })()
      Object.keys(obj).forEach(function (x) { if (!e.v.has(x)) n++; e.v.set(x, str(obj[x])) })
      return n
    },
    hGet: function (k, f) { var e = get(k, 'hash'); return e && e.v.has(f) ? e.v.get(f) : null },
    hGetAll: function (k) { var e = get(k, 'hash'); var o = {}; if (e) e.v.forEach(function (v, f) { o[f] = v }); return o },
    hDel: function (k) { var e = get(k, 'hash'); if (!e) return 0; var n = 0; flat(Array.prototype.slice.call(arguments, 1)).forEach(function (f) { if (e.v.delete(f)) n++ }); if (!e.v.size) store.delete(k); return n },
    hExists: function (k, f) { var e = get(k, 'hash'); return e && e.v.has(f) ? 1 : 0 },
    hLen: function (k) { var e = get(k, 'hash'); return e ? e.v.size : 0 },
    hIncrBy: function (k, f, by) { var e = get(k, 'hash', true); var cur = e.v.has(f) ? Number(e.v.get(f)) : 0; var n = cur + num(by); e.v.set(f, String(n)); return n },
    /* sets */
    sAdd: function (k) { var e = get(k, 'set', true), n = 0; flat(Array.prototype.slice.call(arguments, 1)).forEach(function (m) { m = str(m); if (!e.v.has(m)) { e.v.add(m); n++ } }); return n },
    sRem: function (k) { var e = get(k, 'set'); if (!e) return 0; var n = 0; flat(Array.prototype.slice.call(arguments, 1)).forEach(function (m) { if (e.v.delete(String(m))) n++ }); if (!e.v.size) store.delete(k); return n },
    sMembers: function (k) { var e = get(k, 'set'); return e ? Array.from(e.v) : [] },
    sIsMember: function (k, m) { var e = get(k, 'set'); return e && e.v.has(String(m)) ? 1 : 0 },
    sCard: function (k) { var e = get(k, 'set'); return e ? e.v.size : 0 },
    /* sorted sets */
    zAdd: function (k, items, o) {
      o = o || {}
      var e = get(k, 'zset', true), added = 0, changed = 0
      ;(Array.isArray(items) ? items : [items]).forEach(function (it) {
        var m = str(it.value), s = num(it.score), has = e.v.has(m)
        if (o.NX && has) return
        if (o.XX && !has) return
        if (has && o.GT && !(s > e.v.get(m))) return
        if (has && o.LT && !(s < e.v.get(m))) return
        if (!has) added++
        else if (e.v.get(m) !== s) changed++
        e.v.set(m, s)
      })
      return o.CH ? added + changed : added
    },
    zIncrBy: function (k, by, m) { var e = get(k, 'zset', true); m = str(m); var s = (e.v.get(m) || 0) + num(by); e.v.set(m, s); return s },
    zScore: function (k, m) { var e = get(k, 'zset'); return e && e.v.has(String(m)) ? e.v.get(String(m)) : null },
    zCard: function (k) { var e = get(k, 'zset'); return e ? e.v.size : 0 },
    zRem: function (k) { var e = get(k, 'zset'); if (!e) return 0; var n = 0; flat(Array.prototype.slice.call(arguments, 1)).forEach(function (m) { if (e.v.delete(String(m))) n++ }); if (!e.v.size) store.delete(k); return n },
    zRank: function (k, m) { var e = get(k, 'zset'); if (!e) return null; var i = zsorted(e.v).findIndex(function (x) { return x.value === String(m) }); return i < 0 ? null : i },
    zRevRank: function (k, m) { var r = C.zRank(k, m); return r == null ? null : C.zCard(k) - 1 - r },
    zCount: function (k, min, max) { var e = get(k, 'zset'); if (!e) return 0; var a = bound(min), b = bound(max); return zsorted(e.v).filter(function (x) { return inRange(x.score, a, b) }).length },
    zRangeWithScores: function (k, start, stop, o) {
      o = o || {}
      var e = get(k, 'zset'); if (!e) return []
      var all = zsorted(e.v)
      var res
      if (o.BY === 'SCORE') {
        var a = bound(o.REV ? stop : start), b = bound(o.REV ? start : stop)
        res = all.filter(function (x) { return inRange(x.score, a, b) })
        if (o.REV) res.reverse()
        if (o.LIMIT) res = res.slice(o.LIMIT.offset, o.LIMIT.offset + o.LIMIT.count)
      } else {
        if (o.REV) all.reverse()
        res = slice(all, num(start), num(stop))
      }
      return res
    },
    zRange: function (k, start, stop, o) { return C.zRangeWithScores(k, start, stop, o).map(function (x) { return x.value }) },
    zRemRangeByScore: function (k, min, max) {
      var e = get(k, 'zset'); if (!e) return 0
      var a = bound(min), b = bound(max), n = 0
      Array.from(e.v).forEach(function (x) { if (inRange(x[1], a, b)) { e.v.delete(x[0]); n++ } })
      if (!e.v.size) store.delete(k)
      return n
    },
    /* lists */
    lPush: function (k) { var e = get(k, 'list', true); flat(Array.prototype.slice.call(arguments, 1)).forEach(function (v) { e.v.unshift(str(v)) }); return e.v.length },
    rPush: function (k) { var e = get(k, 'list', true); flat(Array.prototype.slice.call(arguments, 1)).forEach(function (v) { e.v.push(str(v)) }); return e.v.length },
    lPop: function (k) { var e = get(k, 'list'); if (!e) return null; var v = e.v.shift(); if (!e.v.length) store.delete(k); return v === undefined ? null : v },
    rPop: function (k) { var e = get(k, 'list'); if (!e) return null; var v = e.v.pop(); if (!e.v.length) store.delete(k); return v === undefined ? null : v },
    lRange: function (k, start, stop) { var e = get(k, 'list'); return e ? slice(e.v, num(start), num(stop)) : [] },
    lLen: function (k) { var e = get(k, 'list'); return e ? e.v.length : 0 },
    lTrim: function (k, start, stop) { var e = get(k, 'list'); if (e) { e.v = slice(e.v, num(start), num(stop)); if (!e.v.length) store.delete(k) } return 'OK' },
    /* pub/sub */
    publish: function (ch, msg) { var ls = channels[ch] || []; ls.forEach(function (fn) { queueMicrotask(function () { fn(String(msg), ch) }) }); return ls.length },
  }

  // Redis 8.4+: shartli o‘chirish — DELEX key IFEQ qiymat (qulfni faqat egasi bo‘shatadi)
  C.delEx = function (k, cond, val) {
    var e = alive(k)
    if (!e) return 0
    if (cond) {
      if (e.t !== 'string') throw wrongType()
      var eq = e.v === String(val)
      if ((cond === 'IFEQ' && !eq) || (cond === 'IFNE' && eq)) return 0
    }
    store.delete(k); return 1
  }
  // xom buyruq: client.sendCommand(['DELEX', key, 'IFEQ', token]) — bir nechta keng tarqalganlari
  function raw(args) {
    var a = args.map(String), name = a[0].toUpperCase()
    if (name === 'DELEX') return C.delEx(a[1], a[2] && a[2].toUpperCase(), a[3])
    if (name === 'GET') return C.get(a[1])
    if (name === 'DEL') return C.del(a.slice(1))
    if (name === 'INCR') return C.incr(a[1])
    if (name === 'PING') return 'PONG'
    if (name === 'SET') {
      var o = {}
      for (var i = 3; i < a.length; i++) { var f = a[i].toUpperCase(); if (f === 'EX' || f === 'PX') o[f] = a[++i]; else o[f] = true }
      return C.set(a[1], a[2], o)
    }
    throw new Error("O‘quv Redis’da sendCommand faqat DELEX, GET, SET, DEL, INCR, PING ni biladi: " + name)
  }

  var UNSUPPORTED = { eval: 'EVAL/Lua', evalSha: 'EVALSHA/Lua', blPop: 'BLPOP (bloklovchi)', brPop: 'BRPOP (bloklovchi)', watch: 'WATCH' }

  function makeClient(opts) {
    var open = false, subscriber = false, subs = []
    var client = {
      options: opts || {},
      get isOpen() { return open },
      get isReady() { return open },
      connect: function () { open = true; return Promise.resolve(client) },
      quit: function () { open = false; return Promise.resolve('OK') },
      close: function () { open = false; return Promise.resolve() },
      disconnect: function () { open = false; return Promise.resolve() },
      destroy: function () { open = false },
      on: function () { return client },
      duplicate: function () { return makeClient(opts) },
      subscribe: function (ch, fn) {
        if (!open) return Promise.reject(closed())
        subscriber = true
        ;[].concat(ch).forEach(function (c) { (channels[c] = channels[c] || []).push(fn); subs.push([c, fn]) })
        return Promise.resolve()
      },
      unsubscribe: function (ch) {
        subs = subs.filter(function (s) { if (ch && s[0] !== ch) return true; channels[s[0]] = (channels[s[0]] || []).filter(function (f) { return f !== s[1] }); return false })
        return Promise.resolve()
      },
      sendCommand: function (args) {
        return new Promise(function (res, rej) {
          if (!open) return rej(closed())
          try { stats.commands++; res(raw(args)) } catch (e) { rej(e) }
        })
      },
      multi: function () {
        var q = []
        var m = { exec: function () {
          if (!open) return Promise.reject(closed())
          var out = q.map(function (c) { stats.commands++; return C[c[0]].apply(null, c[1]) })
          return Promise.resolve(out)
        } }
        Object.keys(C).forEach(function (name) { m[name] = function () { q.push([name, Array.prototype.slice.call(arguments)]); return m } })
        m.execAsPipeline = m.exec
        return m
      },
    }
    function closed() { var e = new Error('The client is closed — avval await client.connect()'); e.name = 'ClientClosedError'; return e }
    Object.keys(C).forEach(function (name) {
      client[name] = function () {
        var args = arguments
        return new Promise(function (res, rej) {
          if (!open) return rej(closed())
          if (subscriber) return rej(new Error('Subscriber rejimidagi klientda oddiy buyruqlar ishlamaydi — client.duplicate() ishlating'))
          try { stats.commands++; stats.by[name] = (stats.by[name] || 0) + 1; res(C[name].apply(null, args)) } catch (e) { rej(e) }
        })
      }
    })
    Object.keys(UNSUPPORTED).forEach(function (name) {
      client[name] = function () { return Promise.reject(new Error('O‘quv Redis’da ' + UNSUPPORTED[name] + ' yo‘q — atomar buyruqlar yoki MULTI bilan yozing')) }
    })
    // katta harfli taxalluslar (ioredis uslubi emas, node-redis’dagi kabi: client.SET(...))
    Object.keys(C).forEach(function (name) { client[name.toUpperCase()] = client[name] })
    return client
  }

  var mod = { createClient: makeClient }
  mod.default = mod
  window.__mods = Object.assign(window.__mods || {}, { redis: mod })
  window.redisStats = stats
  window.__redisStore = store
})()
