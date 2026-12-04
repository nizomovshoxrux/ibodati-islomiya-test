/* O‘quv Voyage AI (sandbox, classic script): `voyageai` klientining embed/rerank qismi.
   Haqiqiy model yo‘q — “o‘yinchoq” embedding: so‘z o‘zaklari + ma’no guruhlari (sinonimlar)
   + harf uchliklari, xesh orqali d o‘lchamli vektorga, uzunligi 1 ga normallangan.
   Shu sabab “parolni unutdim” va “password reset” yaqin chiqadi, “to‘lov” va “eksport” — uzoq.
   Deterministik: bir xil matn → bir xil vektor. window.toyEmbed(text, dim) — testlar uchun. */
(function () {
  var GROUPS = {
    TASK: ['vazifa', 'task', 'topshiriq', 'todo', 'tiket', 'ticket'],
    PROJECT: ['loyiha', 'project', 'board', 'doska'],
    DEADLINE: ['muddat', 'deadline', 'sana', 'due', 'kechik', 'overdue', 'kalendar', 'calendar'],
    NOTIFY: ['eslatma', 'reminder', 'bildirishnoma', 'notification', 'xabarnoma', 'push', 'ogohlantir'],
    AUTH: ['parol', 'password', 'login', 'kirish', 'auth', 'akkaunt', 'account', 'tikla', 'reset', 'unut', 'forgot', '2fa', 'sign'],
    BILLING: ['to\'lov', 'tolov', 'payment', 'pay', 'pul', 'karta', 'card', 'obuna', 'subscription', 'tarif', 'plan', 'narx', 'price', 'invoice', 'billing', 'hisob-faktura'],
    REFUND: ['qaytar', 'refund', 'return', 'kompensatsiya'],
    EXPORT: ['eksport', 'export', 'csv', 'excel', 'yuklab', 'download', 'hisobot', 'report'],
    TEAM: ['jamoa', 'team', 'a\'zo', 'member', 'taklif', 'invite', 'hamkasb', 'rol', 'role', 'admin'],
    DELETE: ['o\'chir', 'ochir', 'delete', 'remove', 'arxiv', 'archive', 'bekor', 'cancel', 'tiklab'],
    ERROR: ['xato', 'error', 'bug', 'nosoz', 'ishlamay', 'muammo', 'problem', 'crash', 'qotib'],
    MOBILE: ['mobil', 'mobile', 'ilova', 'app', 'telefon', 'phone', 'android', 'ios', 'iphone'],
    INTEGRATION: ['integratsiya', 'integration', 'api', 'webhook', 'slack', 'telegram', 'kalit', 'key', 'token'],
    SECURITY: ['xavfsiz', 'security', 'ruxsat', 'permission', 'maxfiy', 'private', 'shifr', 'encrypt'],
    LIMIT: ['limit', 'chegara', 'kvota', 'quota', 'maksimal', 'ko\'p'],
  }
  var STOP = ('va bilan uchun bu u men sen biz siz ular qanday nima nega qachon qayerda qaysi mi ham esa lekin yoki bir har eng juda shu ' +
    'o\'sha kerak mumkin qilib qilish qila bo\'ladi bo\'lsa edi emas yo\'q bor nechta qancha deb agar uni buni menga sizga ' +
    'the a an is are was to of in on at for and or how what why when where do does did i my me you your can could with it be by from this that not no').split(' ')
  var STOPSET = {}; STOP.forEach(function (w) { STOPSET[w] = 1 })
  var SUFFIX = ['larimizni', 'laringizni', 'larimiz', 'laringiz', 'lardan', 'larning', 'larni', 'larga', 'larda', 'lari', 'lar',
    'ingizni', 'imizni', 'ingiz', 'imiz', 'ning', 'dagi', 'dan', 'gan', 'yapti', 'yapman', 'moqda', 'moq', 'adi', 'ini', 'ni', 'ga', 'da', 'ka', 'qa', 'si', 'mi', 'im', 'ing', 'ish', 'ib', 'di', 'dim',
    'ing', 'ed', 'es', 's']
  function norm(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/[‘’ʻʼ`´]/g, '\'').replace(/o'/g, 'o\'').replace(/g'/g, 'g\'')
  }
  function stem(w) {
    for (var pass = 0; pass < 3; pass++) {
      var cut = false
      for (var i = 0; i < SUFFIX.length; i++) {
        var s = SUFFIX[i]
        if (w.length - s.length >= 3 && w.slice(-s.length) === s) { w = w.slice(0, -s.length); cut = true; break }
      }
      if (!cut) break
    }
    return w
  }
  function words(text) { return (norm(text).match(/[a-z0-9а-яёўқғҳ']+/g) || []).map(function (w) { return w.replace(/^'+|'+$/g, '') }).filter(function (w) { return w && !STOPSET[w] }) }
  function concepts(w) {
    var out = []
    Object.keys(GROUPS).forEach(function (g) { if (GROUPS[g].some(function (p) { return w.indexOf(p) === 0 })) out.push(g) })
    return out
  }
  function h32(s, seed) { var h = 2166136261 ^ seed; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 }
  function features(text) {
    var f = {}
    function add(k, w) { f[k] = (f[k] || 0) + w }
    words(text).forEach(function (w) {
      var st = stem(w)
      add('w:' + st, 1)
      concepts(w).forEach(function (c) { add('c:' + c, 2) })
      var g = '#' + st + '#'
      for (var i = 0; i + 3 <= g.length; i++) add('t:' + g.slice(i, i + 3), 0.25)
    })
    return f
  }
  function embedOne(text, dim) {
    var v = new Float64Array(dim)
    var f = features(text)
    Object.keys(f).forEach(function (k) {
      var w = 1 + Math.log(f[k] / (k[0] === 'c' ? 2 : k[0] === 't' ? 0.25 : 1)) // sublinear tf
      w *= k[0] === 'c' ? 2 : k[0] === 't' ? 0.25 : 1
      for (var s = 0; s < 2; s++) {
        var h = h32(k, s * 7919 + 13)
        v[h % dim] += (h & 0x80000000 ? -1 : 1) * w
      }
    })
    var n = 0; for (var i = 0; i < dim; i++) n += v[i] * v[i]
    n = Math.sqrt(n) || 1
    var out = new Array(dim)
    for (var j = 0; j < dim; j++) out[j] = Math.round((v[j] / n) * 1e6) / 1e6
    return out
  }
  function cos(a, b) { var s = 0, na = 0, nb = 0; for (var i = 0; i < a.length; i++) { s += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i] } return s / (Math.sqrt(na * nb) || 1) }
  function tok(s) { s = String(s || ''); return s ? Math.ceil(s.length / 3) : 0 }

  var EMBED = {
    'voyage-4-large': { dims: [256, 512, 1024, 2048], def: 1024, maxTok: 120000 },
    'voyage-4': { dims: [256, 512, 1024, 2048], def: 1024, maxTok: 320000 },
    'voyage-4-lite': { dims: [256, 512, 1024, 2048], def: 1024, maxTok: 1000000 },
    'voyage-3-large': { dims: [256, 512, 1024, 2048], def: 1024, maxTok: 120000 },
    'voyage-3.5': { dims: [256, 512, 1024, 2048], def: 1024, maxTok: 320000 },
    'voyage-3.5-lite': { dims: [256, 512, 1024, 2048], def: 1024, maxTok: 1000000 },
    'voyage-code-4': { dims: [256, 512, 1024, 2048], def: 1024, maxTok: 120000 },
    'voyage-code-3': { dims: [256, 512, 1024, 2048], def: 1024, maxTok: 120000 },
  }
  var RERANK = { 'rerank-3': 1, 'rerank-3-lite': 1, 'rerank-2.5': 1, 'rerank-2.5-lite': 1 }

  class VoyageAIError extends Error {
    constructor(o) {
      super((o && o.message) || 'VoyageAIError')
      this.name = 'VoyageAIError'
      this.statusCode = o && o.statusCode
      this.body = o && o.body
    }
  }
  var stats = { calls: 0, tokens: 0, fails: [], requests: [] }
  function err(status, detail) { return new VoyageAIError({ message: 'Status code: ' + status + '\nBody: ' + JSON.stringify({ detail: detail }), statusCode: status, body: { detail: detail } }) }
  function tick() { return Promise.resolve() }

  class VoyageAIClient {
    constructor(o) {
      o = o || {}
      var env = (window.process && window.process.env) || {}
      this.apiKey = o.apiKey !== undefined ? o.apiKey : env.VOYAGE_API_KEY !== undefined ? env.VOYAGE_API_KEY : 'pa-sandbox'
    }
    async embed(req) {
      await tick()
      stats.calls++
      stats.requests.push(JSON.parse(JSON.stringify(Object.assign({ op: 'embed' }, req || {}))))
      if (stats.fails.length) { var f = stats.fails.shift(); throw err(f.status, f.detail || 'Rate limit exceeded') }
      if (!this.apiKey) throw err(401, 'No API key provided')
      req = req || {}
      var M = EMBED[req.model]
      if (!req.model) throw err(400, 'model: Field required')
      if (!M) throw err(400, 'Model ' + req.model + ' is not supported. Supported models: ' + Object.keys(EMBED).join(', '))
      var input = typeof req.input === 'string' ? [req.input] : req.input
      if (!Array.isArray(input) || !input.length) throw err(400, 'input: must be a non-empty string or list of strings')
      if (input.length > 1000) throw err(400, 'The maximum length of the input list is 1000, but got ' + input.length)
      if (input.some(function (s) { return typeof s !== 'string' || !s.length })) throw err(400, 'input: every item must be a non-empty string')
      if (req.inputType != null && req.inputType !== 'query' && req.inputType !== 'document') throw err(400, 'inputType: must be "query", "document" or null')
      var dim = req.outputDimension != null ? req.outputDimension : M.def
      if (M.dims.indexOf(dim) < 0) throw err(400, 'outputDimension ' + dim + ' is not supported for ' + req.model + '. Supported: ' + M.dims.join(', '))
      var total = input.reduce(function (s, t) { return s + tok(t) }, 0)
      if (total > M.maxTok) throw err(400, 'The total number of tokens in the list is ' + total + ', which exceeds the limit of ' + M.maxTok + ' for ' + req.model)
      stats.tokens += total
      return {
        object: 'list',
        data: input.map(function (t, i) { return { object: 'embedding', embedding: embedOne(t, dim), index: i } }),
        model: req.model,
        usage: { totalTokens: total },
      }
    }
    async rerank(req) {
      await tick()
      stats.calls++
      stats.requests.push(JSON.parse(JSON.stringify(Object.assign({ op: 'rerank' }, req || {}))))
      req = req || {}
      if (!RERANK[req.model]) throw err(400, 'Model ' + req.model + ' is not supported for reranking. Supported models: rerank-3, rerank-3-lite, rerank-2.5, rerank-2.5-lite')
      if (typeof req.query !== 'string' || !req.query) throw err(400, 'query: Field required')
      if (!Array.isArray(req.documents) || !req.documents.length) throw err(400, 'documents: must be a non-empty list')
      if (req.documents.length > 1000) throw err(400, 'The number of documents cannot exceed 1000')
      var q = embedOne(req.query, 512)
      var qs = words(req.query).map(stem)
      var rows = req.documents.map(function (d, i) {
        var ds = words(d).map(stem)
        var hit = qs.length ? qs.filter(function (s) { return ds.indexOf(s) >= 0 }).length / qs.length : 0
        var score = 0.65 * Math.max(0, cos(q, embedOne(d, 512))) + 0.35 * hit
        var r = { index: i, relevanceScore: Math.round(score * 1e4) / 1e4 }
        if (req.returnDocuments) r.document = d
        return r
      }).sort(function (a, b) { return b.relevanceScore - a.relevanceScore || a.index - b.index })
      if (req.topK != null) rows = rows.slice(0, req.topK)
      var total = tok(req.query) * req.documents.length + req.documents.reduce(function (s, d) { return s + tok(d) }, 0)
      stats.tokens += total
      return { object: 'list', data: rows, model: req.model, usage: { totalTokens: total } }
    }
  }
  var mod = { VoyageAIClient: VoyageAIClient, VoyageAIError: VoyageAIError, VoyageAI: {} }
  mod.default = mod
  window.__mods = Object.assign(window.__mods || {}, { voyageai: mod })
  window.toyEmbed = function (text, dim) { return embedOne(text, dim || 1024) }
  window.voyageStats = stats
  stats.reset = function () { stats.calls = 0; stats.tokens = 0; stats.fails.length = 0; stats.requests.length = 0 }
  window.voyageFail = function (status, detail) { stats.fails.push({ status: status || 429, detail: detail }) }
})()
