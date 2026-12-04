/* Backend shims for the sandbox (classic script): Node globals, EventEmitter,
   a teaching version of Express 5 and a supertest-like request(app). No real network. */
(function () {
  var post = window.__post || function () {}
  var realST = window.__realST || window.setTimeout

  /* ---------- process & timers ---------- */
  var listeners = {}
  window.process = {
    env: { NODE_ENV: 'development' }, argv: ['node', '/app/src/main.js'], exitCode: undefined,
    platform: 'linux', version: 'v26.14.0', versions: { node: '26.14.0', v8: '14.6' }, pid: 4242,
    cwd: function () { return '/app' },
    nextTick: function (fn) { var a = Array.prototype.slice.call(arguments, 1); queueMicrotask(function () { fn.apply(null, a) }) },
    on: function (ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); return this },
    once: function (ev, fn) { return this.on(ev, fn) },
    off: function (ev, fn) { listeners[ev] = (listeners[ev] || []).filter(function (f) { return f !== fn }); return this },
    emit: function (ev) { var a = Array.prototype.slice.call(arguments, 1); (listeners[ev] || []).forEach(function (f) { f.apply(null, a) }); return !!(listeners[ev] || []).length },
    exit: function (code) { post({ type: 'log', level: 'warn', parts: [{ k: 'str', s: 'process.exit(' + (code === undefined ? 0 : code) + ') — sandbox’da jarayon to‘xtatilmaydi' }] }) },
    memoryUsage: function () { return { rss: 52e6, heapTotal: 31e6, heapUsed: 19e6, external: 2e6 } },
    uptime: function () { return performance.now() / 1000 },
    hrtime: { bigint: function () { return BigInt(Math.round(performance.now() * 1e6)) } },
  }
  window.setImmediate = function (fn) { var a = Array.prototype.slice.call(arguments, 1); return setTimeout(function () { fn.apply(null, a) }, 0) }
  window.clearImmediate = function (id) { clearTimeout(id) }

  /* ---------- EventEmitter ---------- */
  function EventEmitter() { this._ev = {} }
  EventEmitter.prototype.on = EventEmitter.prototype.addListener = function (n, f) { (this._ev[n] = this._ev[n] || []).push(f); return this }
  EventEmitter.prototype.prependListener = function (n, f) { (this._ev[n] = this._ev[n] || []).unshift(f); return this }
  EventEmitter.prototype.once = function (n, f) { var self = this; function w() { self.off(n, w); return f.apply(this, arguments) } w.listener = f; return this.on(n, w) }
  EventEmitter.prototype.off = EventEmitter.prototype.removeListener = function (n, f) { var l = this._ev[n]; if (l) this._ev[n] = l.filter(function (x) { return x !== f && x.listener !== f }); return this }
  EventEmitter.prototype.removeAllListeners = function (n) { if (n) delete this._ev[n]; else this._ev = {}; return this }
  EventEmitter.prototype.listenerCount = function (n) { return (this._ev[n] || []).length }
  EventEmitter.prototype.listeners = function (n) { return (this._ev[n] || []).map(function (f) { return f.listener || f }) }
  EventEmitter.prototype.eventNames = function () { return Object.keys(this._ev).filter(function (k) { return this._ev[k].length }, this) }
  EventEmitter.prototype.emit = function (n) {
    var a = Array.prototype.slice.call(arguments, 1)
    var l = (this._ev[n] || []).slice()
    if (n === 'error' && !l.length) { var e = a[0] instanceof Error ? a[0] : new Error('Unhandled error. (' + a[0] + ')'); throw e }
    for (var i = 0; i < l.length; i++) l[i].apply(this, a)
    return l.length > 0
  }
  function onceP(em, n, opts) {
    return new Promise(function (res, rej) {
      function ok() { em.off('error', bad); res(Array.prototype.slice.call(arguments)) }
      function bad(e) { em.off(n, ok); rej(e) }
      em.once(n, ok); if (n !== 'error') em.once('error', bad)
      if (opts && opts.signal) opts.signal.addEventListener('abort', function () { em.off(n, ok); em.off('error', bad); rej(opts.signal.reason) })
    })
  }
  if (typeof Symbol !== 'undefined') EventEmitter.EventEmitter = EventEmitter
  window.EventEmitter = EventEmitter



  /* ---------- Buffer (minimal, on top of Uint8Array) ---------- */
  var enc8 = new TextEncoder(), dec8 = new TextDecoder()
  function b64(bytes, url) {
    var bin = ''; for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
    var s = btoa(bin)
    return url ? s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : s
  }
  function unb64(s) {
    s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='
    var bin = atob(s), out = new Uint8Array(bin.length)
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
    return out
  }
  class Buffer extends Uint8Array {
    static from(v, enc) {
      if (typeof v === 'string') {
        enc = (enc || 'utf8').toLowerCase()
        var bytes = enc === 'base64' || enc === 'base64url' ? unb64(v) : enc === 'hex' ? new Uint8Array((v.match(/../g) || []).map(function (h) { return parseInt(h, 16) })) : enc === 'latin1' || enc === 'binary' ? Uint8Array.from(v, function (c) { return c.charCodeAt(0) & 255 }) : enc8.encode(v)
        var b = new Buffer(bytes.length); b.set(bytes); return b
      }
      if (v instanceof ArrayBuffer) return new Buffer(v)
      var c = new Buffer(v.length); c.set(v); return c
    }
    static alloc(n, fill) { var b = new Buffer(n); if (fill !== undefined) b.fill(typeof fill === 'number' ? fill : 0); return b }
    static concat(list, total) {
      var len = total !== undefined ? total : list.reduce(function (s, x) { return s + x.length }, 0)
      var out = new Buffer(len), off = 0
      list.forEach(function (x) { out.set(x.subarray(0, Math.max(0, Math.min(x.length, len - off))), off); off += x.length })
      return out
    }
    static byteLength(s, enc) { return typeof s === 'string' ? Buffer.from(s, enc).length : s.byteLength }
    static isBuffer(x) { return x instanceof Buffer }
    toString(enc, start, end) {
      var v = this.subarray(start || 0, end === undefined ? this.length : end)
      enc = (enc || 'utf8').toLowerCase()
      if (enc === 'hex') return Array.from(v, function (x) { return x.toString(16).padStart(2, '0') }).join('')
      if (enc === 'base64') return b64(v, false)
      if (enc === 'base64url') return b64(v, true)
      if (enc === 'latin1' || enc === 'binary') return Array.from(v, function (x) { return String.fromCharCode(x) }).join('')
      return dec8.decode(v)
    }
    equals(o) { if (o.length !== this.length) return false; for (var i = 0; i < this.length; i++) if (this[i] !== o[i]) return false; return true }
    toJSON() { return { type: 'Buffer', data: Array.from(this) } }
  }
  window.Buffer = Buffer

  /* ---------- node:path (posix) ---------- */
  function normalizeArr(parts, abs) {
    var out = []
    parts.forEach(function (p) {
      if (!p || p === '.') return
      if (p === '..') { if (out.length && out[out.length - 1] !== '..') out.pop(); else if (!abs) out.push('..') }
      else out.push(p)
    })
    return out
  }
  var path = {
    sep: '/', delimiter: ':',
    normalize: function (p) { var abs = p[0] === '/'; var r = normalizeArr(p.split('/'), abs).join('/'); return (abs ? '/' : '') + r || (abs ? '/' : '.') },
    join: function () { var a = Array.prototype.slice.call(arguments).filter(function (x) { return x !== '' }); return a.length ? path.normalize(a.join('/')) : '.' },
    resolve: function () {
      var a = Array.prototype.slice.call(arguments), r = ''
      for (var i = a.length - 1; i >= 0 && r[0] !== '/'; i--) r = a[i] + (r ? '/' + r : '')
      if (r[0] !== '/') r = '/app/' + r
      return '/' + normalizeArr(r.split('/'), true).join('/')
    },
    isAbsolute: function (p) { return p[0] === '/' },
    basename: function (p, ext) { var b = p.replace(/\/+$/, '').split('/').pop(); return ext && b.endsWith(ext) ? b.slice(0, -ext.length) : b },
    dirname: function (p) { var a = p.replace(/\/+$/, '').split('/'); a.pop(); return a.join('/') || (p[0] === '/' ? '/' : '.') },
    extname: function (p) { var b = path.basename(p); var i = b.lastIndexOf('.'); return i > 0 ? b.slice(i) : '' },
    relative: function (from, to) {
      var f = path.resolve(from).split('/').filter(Boolean), t = path.resolve(to).split('/').filter(Boolean), i = 0
      while (i < f.length && i < t.length && f[i] === t[i]) i++
      return f.slice(i).map(function () { return '..' }).concat(t.slice(i)).join('/')
    },
    parse: function (p) { var ext = path.extname(p); var base = path.basename(p); return { root: p[0] === '/' ? '/' : '', dir: path.dirname(p), base: base, ext: ext, name: ext ? base.slice(0, -ext.length) : base } },
  }
  path.posix = path

  /* ---------- mini Express 5 ---------- */
  var STATUS = { 200: 'OK', 201: 'Created', 202: 'Accepted', 204: 'No Content', 301: 'Moved Permanently', 302: 'Found', 304: 'Not Modified', 400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 405: 'Method Not Allowed', 409: 'Conflict', 412: 'Precondition Failed', 413: 'Payload Too Large', 415: 'Unsupported Media Type', 422: 'Unprocessable Entity', 428: 'Precondition Required', 429: 'Too Many Requests', 500: 'Internal Server Error', 502: 'Bad Gateway', 503: 'Service Unavailable', 504: 'Gateway Timeout' }
  function compile(path, end) {
    if (path instanceof RegExp) return { re: path, keys: [] }
    var keys = []
    var src = String(path).replace(/[.+?^$()[\]\\|]/g, function (c) { return c === '{' || c === '}' ? c : '\\' + c })
      .replace(/\{([^}]*)\}/g, '(?:$1)?')
      .replace(/:(\w+)/g, function (_, k) { keys.push({ n: k, star: false }); return '([^/]+?)' })
      .replace(/\*(\w+)/g, function (_, k) { keys.push({ n: k, star: true }); return '(.+)' })
    if (src.length > 1 && src[src.length - 1] === '/') src = src.slice(0, -1)
    return { re: new RegExp('^' + src + (end ? '\\/?$' : '(?=\\/|$)'), 'i'), keys: keys }
  }
  function match(layer, path) {
    if (layer.all) return { params: {}, matched: '' }
    var m = layer.c.re.exec(path)
    if (!m) return null
    var params = {}
    layer.c.keys.forEach(function (k, i) {
      var v = m[i + 1]
      if (v !== undefined) params[k.n] = k.star ? decodeURIComponent(v).split('/') : decodeURIComponent(v)
    })
    return { params: params, matched: m[0] }
  }
  function isPromise(x) { return x && typeof x.then === 'function' }
  function makeRouter(opts) {
    opts = opts || {}
    var stack = []
    function router(req, res, next) { router.handle(req, res, next) }
    router.stack = stack
    router.use = function () {
      var a = Array.prototype.slice.call(arguments), path = '/'
      if (typeof a[0] === 'string' || a[0] instanceof RegExp) path = a.shift()
      a = a.flat(Infinity)
      a.forEach(function (fn) { stack.push({ path: path, c: compile(path, false), use: true, fn: fn, all: path === '/' }) })
      return router
    }
    ;['get', 'post', 'put', 'patch', 'delete', 'head', 'options', 'all'].forEach(function (m) {
      router[m] = function (path) {
        if (m === 'get' && arguments.length === 1 && router.settings) return router.settings[path]
        var fns = Array.prototype.slice.call(arguments, 1).flat(Infinity)
        if (!fns.length) throw new TypeError('app.' + m + '(' + path + ') — handler berilmadi')
        stack.push({ path: path, c: compile(path, true), method: m === 'all' ? null : m.toUpperCase(), fns: fns })
        return router
      }
    })
    router.route = function (path) {
      var r = {}
      ;['get', 'post', 'put', 'patch', 'delete', 'all'].forEach(function (m) { r[m] = function () { router[m].apply(router, [path].concat(Array.prototype.slice.call(arguments))); return r } })
      return r
    }
    router.handle = function (req, res, out) {
      var idx = 0
      var parentParams = req.params || {}
      var saved = { url: req.url, baseUrl: req.baseUrl }
      function restore() { req.url = saved.url; req.baseUrl = saved.baseUrl }
      function next(err) {
        restore()
        if (err === 'router') return out()
        if (err === 'route') err = undefined
        var layer = stack[idx++]
        if (!layer) return out(err)
        var path = req.url.split('?')[0] || '/'
        var m = match(layer, path)
        if (!m) return next(err)
        if (!layer.use) {
          var meth = req.method
          if (layer.method && layer.method !== meth && !(layer.method === 'GET' && meth === 'HEAD')) return next(err)
          req.params = Object.assign({}, opts.mergeParams ? parentParams : {}, m.params)
          return runChain(layer.fns, err, next)
        }
        // middleware / sub-router: strip the mount path
        req.params = Object.assign({}, opts.mergeParams ? parentParams : {}, m.params)
        var fn = layer.fn
        if (m.matched && m.matched !== '/') {
          req.baseUrl = (saved.baseUrl || '') + m.matched
          req.url = req.url.slice(m.matched.length) || '/'
          if (req.url[0] !== '/') req.url = '/' + req.url
        }
        callOne(fn, err, function (e) { next(e) })
      }
      function runChain(fns, err, done) {
        var i = 0
        function step(e) {
          if (e === 'route') return done()
          var fn = fns[i++]
          if (!fn) return done(e)
          callOne(fn, e, step)
        }
        step(err)
      }
      function callOne(fn, err, cb) {
        var arity = fn.length
        var called = false
        function nx(e) { if (called) return; called = true; cb(e) }
        try {
          var r
          if (err !== undefined && err !== null) {
            if (arity !== 4) return nx(err)
            r = fn(err, req, res, nx)
          } else {
            if (arity === 4) return nx()
            r = fn(req, res, nx)
          }
          if (isPromise(r)) r.then(null, function (e) { nx(e || new Error('Rejected promise')) })
        } catch (e) { nx(e) }
      }
      next()
    }
    return router
  }
  function express() {
    var app = makeRouter()
    app.settings = { env: 'development', 'x-powered-by': true }
    app.locals = {}
    app.set = function (k, v) { app.settings[k] = v; return app }
    app.enable = function (k) { app.settings[k] = true; return app }
    app.disable = function (k) { app.settings[k] = false; return app }
    app.listen = function (port, cb) {
      if (typeof port === 'function') { cb = port; port = 3000 }
      realST(function () { cb && cb() }, 0)
      return { close: function (c) { c && realST(c, 0); return this }, address: function () { return { port: port || 3000 } }, on: function () { return this } }
    }
    app._isApp = true
    return app
  }
  express.Router = function (opts) { return makeRouter(opts) }
  express.json = function (opts) {
    opts = opts || {}
    var limit = parseLimit(opts.limit || '100kb')
    return function jsonParser(req, res, next) {
      if (req._bodyParsed) return next()
      var ct = (req.headers['content-type'] || '').toLowerCase()
      if (req._raw === undefined || ct.indexOf('json') === -1) return next()
      req._bodyParsed = true
      if (req._raw.length > limit) { var e = new Error('request entity too large'); e.status = 413; e.type = 'entity.too.large'; return next(e) }
      try { req.body = req._raw === '' ? {} : JSON.parse(req._raw) } catch (x) {
        var er = new SyntaxError(x.message); er.status = 400; er.type = 'entity.parse.failed'; er.body = req._raw; return next(er)
      }
      next()
    }
  }
  express.urlencoded = function () {
    return function (req, res, next) {
      var ct = (req.headers['content-type'] || '').toLowerCase()
      if (req._raw !== undefined && ct.indexOf('urlencoded') !== -1 && !req._bodyParsed) { req._bodyParsed = true; req.body = Object.fromEntries(new URLSearchParams(req._raw)) }
      next()
    }
  }
  express.static = function () { return function (req, res, next) { next() } }
  function parseLimit(l) {
    if (typeof l === 'number') return l
    var m = /^(\d+(?:\.\d+)?)\s*(b|kb|mb)?$/i.exec(l)
    var n = m ? Number(m[1]) : 102400
    var u = m && m[2] ? m[2].toLowerCase() : 'b'
    return Math.round(n * (u === 'mb' ? 1048576 : u === 'kb' ? 1024 : 1))
  }

  function parseQuery(qs) {
    var out = {}
    new URLSearchParams(qs).forEach(function (v, k) {
      if (Object.prototype.hasOwnProperty.call(out, k)) out[k] = [].concat(out[k], v)
      else out[k] = v
    })
    return out
  }
  function makeReq(method, url, headers, raw) {
    var q = url.indexOf('?') >= 0 ? url.slice(url.indexOf('?') + 1) : ''
    var req = {
      method: method, url: url, originalUrl: url, baseUrl: '', headers: headers, params: {}, body: undefined, _raw: raw,
      query: parseQuery(q), ip: '127.0.0.1', ips: [], protocol: 'http', secure: false, hostname: 'localhost',
      get: function (n) { return headers[String(n).toLowerCase()] }, header: function (n) { return headers[String(n).toLowerCase()] },
      is: function (t) { var ct = headers['content-type'] || ''; return ct.indexOf(t.replace(/^\*\//, '')) !== -1 ? t : false },
      accepts: function (t) { var a = headers.accept || '*/*'; return a.indexOf('*/*') !== -1 || a.indexOf(t) !== -1 ? t : false },
      signal: new AbortController().signal,
      on: function () { return req }, once: function () { return req }, off: function () { return req },
    }
    Object.defineProperty(req, 'path', { get: function () { return req.url.split('?')[0] || '/' }, enumerable: true })
    return req
  }
  function makeRes(done) {
    var h = {}, ended = false, fin = [], buf = '', streaming = false
    var res = {
      statusCode: 200, locals: {}, get headersSent() { return ended || streaming }, get writableEnded() { return ended },
      status: function (c) { if (!Number.isInteger(c) || c < 100 || c > 999) throw new RangeError('Invalid status code: ' + c); res.statusCode = c; return res },
      set: function (k, v) { if (typeof k === 'object') { for (var x in k) res.set(x, k[x]); return res } guard(); h[String(k).toLowerCase()] = String(v); return res },
      header: function (k, v) { return res.set(k, v) },
      setHeader: function (k, v) { return res.set(k, v) },
      append: function (k, v) { var key = String(k).toLowerCase(); h[key] = h[key] ? [].concat(h[key], v) : v; return res },
      get: function (k) { return h[String(k).toLowerCase()] },
      getHeader: function (k) { return h[String(k).toLowerCase()] },
      removeHeader: function (k) { delete h[String(k).toLowerCase()] },
      type: function (t) { return res.set('content-type', t.indexOf('/') === -1 ? (t === 'json' ? 'application/json' : t === 'html' ? 'text/html' : 'text/plain') + '; charset=utf-8' : t) },
      location: function (u) { return res.set('location', u) },
      cookie: function (name, val, o) {
        o = o || {}
        var s = name + '=' + encodeURIComponent(typeof val === 'object' ? 'j:' + JSON.stringify(val) : val) + '; Path=' + (o.path || '/')
        if (o.maxAge != null) s += '; Max-Age=' + Math.floor(o.maxAge / 1000)
        if (o.httpOnly) s += '; HttpOnly'
        if (o.secure) s += '; Secure'
        if (o.sameSite) s += '; SameSite=' + (o.sameSite === true ? 'Strict' : o.sameSite[0].toUpperCase() + o.sameSite.slice(1))
        return res.append('set-cookie', s)
      },
      clearCookie: function (name, o) { return res.cookie(name, '', Object.assign({}, o, { maxAge: 0 })) },
      redirect: function (a, b) { var code = typeof a === 'number' ? a : 302, url = typeof a === 'number' ? b : a; res.status(code).location(url); res.end() },
      json: function (obj) { if (!h['content-type']) res.set('content-type', 'application/json; charset=utf-8'); return res.end(JSON.stringify(obj === undefined ? null : obj)) },
      send: function (body) {
        if (body === undefined || body === null) return res.end('')
        if (typeof body === 'object') return res.json(body)
        if (typeof body === 'number') { res.statusCode = body; return res.end(STATUS[body] || String(body)) }
        if (!h['content-type']) res.set('content-type', 'text/html; charset=utf-8')
        return res.end(String(body))
      },
      sendStatus: function (c) { res.status(c); if (!h['content-type']) res.set('content-type', 'text/plain; charset=utf-8'); return res.end(STATUS[c] || String(c)) },
      // oqim (SSE): write() bo‘laklarni yig‘adi, supertest javobni end() dan keyin oladi
      writeHead: function (code, hdrs) { res.status(code); if (hdrs) res.set(hdrs); streaming = true; return res },
      flushHeaders: function () { streaming = true },
      write: function (chunk) {
        if (ended) { var e = new Error('write after end'); e.code = 'ERR_STREAM_WRITE_AFTER_END'; throw e }
        streaming = true; buf += String(chunk); return true
      },
      end: function (chunk) {
        if (ended) { var e2 = new Error('Cannot set headers after they are sent to the client'); e2.code = 'ERR_HTTP_HEADERS_SENT'; throw e2 }
        ended = true
        var text = buf + (chunk === undefined ? '' : String(chunk))
        realST(function () { fin.forEach(function (f) { try { f() } catch (e) { console.error(e) } }); done(res, text, h) }, 0)
        return res
      },
      on: function (ev, f) { if (ev === 'finish' || ev === 'close') fin.push(f); return res },
      once: function (ev, f) { return res.on(ev, f) },
    }
    function guard() { if (ended || streaming) { var e = new Error('Cannot set headers after they are sent to the client'); e.code = 'ERR_HTTP_HEADERS_SENT'; throw e } }
    return res
  }

  function finalHandler(req, res) {
    return function (err) {
      if (res.headersSent) { if (err) console.error(err); return }
      if (err) {
        var st = err.status || err.statusCode
        st = Number.isInteger(st) && st >= 400 && st < 600 ? st : 500
        if (st >= 500) console.error(err)
        res.statusCode = st
        res.set('content-type', 'text/html; charset=utf-8')
        res.end(st >= 500 ? STATUS[st] || 'Error' : (err.expose === false ? STATUS[st] : err.message || STATUS[st]))
      } else {
        res.statusCode = 404
        res.set('content-type', 'text/html; charset=utf-8')
        res.end('Cannot ' + req.method + ' ' + req.path)
      }
    }
  }

  function request(app) {
    function make(method) {
      return function (path) {
        var st = { headers: {}, body: undefined, checks: [] }
        var b = {
          set: function (k, v) { if (typeof k === 'object') { for (var x in k) st.headers[x.toLowerCase()] = String(k[x]) } else st.headers[String(k).toLowerCase()] = String(v); return b },
          type: function (t) { st.headers['content-type'] = t === 'json' ? 'application/json' : t === 'form' ? 'application/x-www-form-urlencoded' : t; return b },
          auth: function (token, o) { st.headers.authorization = 'Bearer ' + token; return b },
          query: function (o) { var qs = new URLSearchParams(o).toString(); path += (path.indexOf('?') >= 0 ? '&' : '?') + qs; return b },
          send: function (body) {
            if (typeof body === 'object' && body !== null) { st.body = JSON.stringify(body); if (!st.headers['content-type']) st.headers['content-type'] = 'application/json' }
            else { st.body = String(body); if (!st.headers['content-type']) st.headers['content-type'] = 'text/plain' }
            return b
          },
          expect: function (a, v) { st.checks.push([a, v]); return b },
          then: function (ok, bad) { return run().then(ok, bad) },
          catch: function (f) { return run().catch(f) },
          finally: function (f) { return run().finally(f) },
        }
        var p = null
        function run() {
          if (p) return p
          p = new Promise(function (resolve, reject) {
            var headers = Object.assign({ host: 'localhost', 'user-agent': 'sandbox' }, st.headers)
            var url = path[0] === '/' ? path : '/' + path
            var req = makeReq(method, url, headers, st.body)
            var timer = realST(function () { resolve({ status: 0, statusCode: 0, headers: {}, body: {}, text: '', timedOut: true }); post({ type: 'log', level: 'warn', parts: [{ k: 'str', s: method + ' ' + url + ' — 1,5 soniyada javob qaytmadi (res.json() yoki next() chaqirilmadimi?)' }] }) }, 1500)
            var res = makeRes(function (r, text, h) {
              clearTimeout(timer)
              var ct = String(h['content-type'] || '')
              var body = {}
              if (ct.indexOf('json') !== -1 && text) { try { body = JSON.parse(text) } catch (e) { body = {} } }
              var out = { status: r.statusCode, statusCode: r.statusCode, ok: r.statusCode >= 200 && r.statusCode < 300, headers: h, header: h, type: ct.split(';')[0], body: body, text: method === 'HEAD' ? '' : text }
              try {
                st.checks.forEach(function (c) {
                  if (typeof c[0] === 'number' && c[0] !== out.status) throw new Error('kutilgan status ' + c[0] + ', olindi ' + out.status + (out.text ? ' — ' + out.text.slice(0, 120) : ''))
                  if (typeof c[0] === 'string' && !(c[1] instanceof RegExp ? c[1].test(h[c[0].toLowerCase()] || '') : String(h[c[0].toLowerCase()]) === String(c[1]))) throw new Error('header ' + c[0] + ': kutilgan ' + c[1] + ', olindi ' + h[c[0].toLowerCase()])
                  if (typeof c[0] === 'function') c[0](out)
                })
              } catch (e) { e.name = 'AssertionError'; return reject(e) }
              resolve(out)
            })
            var handler = app.handle ? app : null
            if (!handler) throw new TypeError('request(app): app express() bo‘lishi kerak')
            try { handler.handle(req, res, finalHandler(req, res)) } catch (e) { finalHandler(req, res)(e) }
          })
          return p
        }
        return b
      }
    }
    var api = {}
    ;['get', 'post', 'put', 'patch', 'delete', 'head', 'options'].forEach(function (m) { api[m] = make(m.toUpperCase()) })
    api.del = api.delete
    return api
  }
  window.express = express
  window.request = request
  window.supertest = request

  /* ---------- module table for import rewriting ---------- */
  var timersP = { setTimeout: function (ms, v, o) { return new Promise(function (res, rej) { var t = setTimeout(function () { res(v) }, ms); if (o && o.signal) o.signal.addEventListener('abort', function () { clearTimeout(t); rej(o.signal.reason) }) }) }, setImmediate: function (v) { return new Promise(function (r) { setImmediate(function () { r(v) }) }) } }
  var crypto = { timingSafeEqual: function (a, b) { if (a.length !== b.length) throw new RangeError('Input buffers must have the same byte length'); var d = 0; for (var i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0 }, randomBytes: function (n) { var b = new Buffer(n); window.crypto.getRandomValues(b); return b }, randomUUID: function () { return window.crypto.randomUUID() }, webcrypto: window.crypto, subtle: window.crypto.subtle, getRandomValues: function (a) { return window.crypto.getRandomValues(a) } }
  window.__mods = Object.assign(window.__mods || {}, {
    express: { default: express, Router: express.Router, json: express.json },
    supertest: { default: request },
    'node:events': { default: EventEmitter, EventEmitter: EventEmitter, once: onceP },
    'node:timers/promises': timersP,
    'node:process': { default: window.process, env: window.process.env, nextTick: window.process.nextTick, exit: window.process.exit },
    'node:crypto': Object.assign({ default: crypto }, crypto),
    'node:path': Object.assign({ default: path }, path),
    'node:buffer': { default: { Buffer: Buffer }, Buffer: Buffer },
  })
  window.__mods.events = window.__mods['node:events']
  window.__mods['timers/promises'] = timersP
  window.__mods.process = window.__mods['node:process']
  window.__mods.crypto = window.__mods['node:crypto']
  window.__mods.path = window.__mods['node:path']
  window.__mods.buffer = window.__mods['node:buffer']
})()
