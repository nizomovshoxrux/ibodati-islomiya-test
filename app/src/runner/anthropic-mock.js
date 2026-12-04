/* O‘quv Claude API (sandbox, classic script): `@anthropic-ai/sdk` 1.16 API’sining asosiy qismi.
   Tarmoq yo‘q — javoblarni global `llm` boshqaradi (mashq prelude’i yoki testlar):
     llm.respond((req, ctx) => 'matn' | { text } | { tool, input } | { tools: [...] } | { json } | { refusal } | …)
     llm.queue(reply1, reply2, …)       — navbatdagi javoblar (handler’dan oldin)
     llm.fail(429, { times: 2, retryAfter: 1 })  — keyingi HTTP urinishlar xato bilan
     llm.requests, llm.calls, llm.last, llm.sleeps, llm.reset(), llm.tok(s)
   Tokenlar: taxminan ceil(belgilar / 3). Prompt-kesh: prefiks xeshi, TTL Date.now() bo‘yicha.
   API versiyasi 2026-10-21: temperature/top_p/top_k → 400. */
(function () {
  // gen5 — Claude 5 oilasi: adaptive thinking standart yoqilgan, `enabled` (budget_tokens) → 400
  var MODELS = {
    'claude-fable-5-2': { in: 8, out: 40, w5: 10, w1: 16, read: 0.2, effort: 'high', gen5: true, noDisable: true, noForced: true },
    'claude-opus-5-5': { in: 4, out: 20, w5: 5, w1: 8, read: 0.2, effort: 'medium', gen5: true, noDisable: true, noForced: true },
    'claude-sonnet-5-5': { in: 2, out: 10, w5: 2.5, w1: 4, read: 0.1, effort: 'high', gen5: true, noDisable: true, noForced: true, betweenTools: true },
    'claude-haiku-5-5': { in: 0.1, out: 0.5, w5: 0.125, w1: 0.2, read: 0.01, effort: 'medium', gen5: true, disableHigh: true },
    'claude-opus-5': { in: 5, out: 25, w5: 6.25, w1: 10, read: 0.5, effort: 'high', gen5: true, disableHigh: true },
    'claude-sonnet-5': { in: 2, out: 10, w5: 2.5, w1: 4, read: 0.2, effort: 'high', gen5: true, minCache: 1024 },
    'claude-haiku-4-5': { in: 1, out: 5, w5: 1.25, w1: 2, read: 0.1, minCache: 4096, noAdaptive: true, prefill: true },
  }
  var MAX_OUT = 128000
  var KNOWN = ['model', 'max_tokens', 'messages', 'system', 'tools', 'tool_choice', 'thinking', 'output_config', 'stop_sequences',
    'stream', 'metadata', 'cache_control', 'service_tier', 'speed', 'container', 'inference_geo', 'diagnostics']
  var EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max']
  var THINK_TOK = { low: 16, medium: 48, high: 120, xhigh: 240, max: 400 }

  /* ---------- holat ---------- */
  var S
  function fresh() {
    return { handler: null, queue: [], fails: [], requests: [], calls: 0, ok: 0, sleeps: [], cache: new Map(), ids: 0 }
  }
  S = fresh()

  function tok(s) { s = s == null ? '' : String(s); return s ? Math.ceil(s.length / 3) : 0 }
  function clone(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)) }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return (h >>> 0).toString(36) }
  function pad(n, w) { n = String(n); while (n.length < w) n = '0' + n; return n }
  function nextId(p) { S.ids++; return p + 'mock' + pad(S.ids, 6) + hash(p + S.ids).slice(0, 6) }
  function realSleep(ms) { var st = window.__realST || setTimeout; return new Promise(function (r) { st(r, ms) }) }
  function tick() { return Promise.resolve() }
  // har so‘rov makrotask navbatiga chiqadi — cheksiz async sikl taymerlarni (test timeout) to‘sib qo‘ymasin
  function macro() { var st = window.__realST || setTimeout; return new Promise(function (r) { st(r, 0) }) }

  /* ---------- xatolar (SDK bilan bir xil sinflar) ---------- */
  class AnthropicError extends Error {
    constructor(m) { super(m); Object.defineProperty(this, 'name', { value: new.target.name, writable: true, configurable: true }) }
  }
  class APIError extends AnthropicError {
    constructor(status, error, message, headers) {
      var body = error || {}
      var msg = body.error && body.error.message ? body.error.message : message
      super(status && msg ? status + ' ' + msg : status ? status + ' status code (no body)' : msg || '(no status code or body)')
      this.status = status; this.headers = headers; this.error = error
      this.requestID = headers && headers.get ? headers.get('request-id') : undefined
      this.apiMessage = body.error ? body.error.message : null
      this.type = body.error ? body.error.type : null
      var ec = body.error && body.error.details && body.error.details.error_code
      this.errorCode = typeof ec === 'string' ? ec : null
      this.details = (body.error && body.error.details) || null
    }
  }
  class APIUserAbortError extends APIError { constructor(o) { super(undefined, undefined, (o && o.message) || 'Request was aborted.', undefined) } }
  class APIConnectionError extends APIError { constructor(o) { super(undefined, undefined, (o && o.message) || 'Connection error.', undefined) } }
  class APIConnectionTimeoutError extends APIConnectionError { constructor(o) { super({ message: (o && o.message) || 'Request timed out.' }) } }
  class BadRequestError extends APIError {}
  class AuthenticationError extends APIError {}
  class PaymentRequiredError extends APIError {}
  class PermissionDeniedError extends APIError {}
  class NotFoundError extends APIError {}
  class RequestTimeoutError extends APIError {}
  class ConflictError extends APIError {}
  class ContentTooLargeError extends APIError {}
  class UnprocessableEntityError extends APIError {}
  class RateLimitError extends APIError {}
  class InternalServerError extends APIError {}
  class NotImplementedError extends InternalServerError {}
  class ServiceUnavailableError extends InternalServerError {}
  class GatewayTimeoutError extends InternalServerError {}
  class OverloadedError extends InternalServerError {}
  var BY_STATUS = { 400: BadRequestError, 401: AuthenticationError, 402: PaymentRequiredError, 403: PermissionDeniedError, 404: NotFoundError,
    408: RequestTimeoutError, 409: ConflictError, 413: ContentTooLargeError, 422: UnprocessableEntityError, 429: RateLimitError,
    501: NotImplementedError, 503: ServiceUnavailableError, 504: GatewayTimeoutError, 529: OverloadedError }
  var TYPE_BY_STATUS = { 400: 'invalid_request_error', 401: 'authentication_error', 402: 'billing_error', 403: 'permission_error',
    404: 'not_found_error', 413: 'request_too_large', 429: 'rate_limit_error', 500: 'api_error', 504: 'timeout_error', 529: 'overloaded_error' }
  var MSG_BY_STATUS = { 401: 'invalid x-api-key', 402: 'Your credit balance is too low to access the Claude API.', 403: 'Your API key does not have permission to use the specified resource.',
    413: 'Request exceeds the maximum allowed number of bytes.', 429: 'This request would exceed your organization’s rate limit. Please try again later.',
    500: 'Internal server error', 503: 'Service unavailable', 504: 'Request timed out', 529: 'Overloaded' }
  APIError.generate = function (status, error, message, headers) {
    if (!status || !headers) return new APIConnectionError({ message: message })
    var C = BY_STATUS[status] || (status >= 500 ? InternalServerError : APIError)
    return new C(status, error, message, headers)
  }
  function apiErr(status, message, extra) {
    extra = extra || {}
    var rid = nextId('req_')
    var h = { 'request-id': rid, 'content-type': 'application/json' }
    if (extra.retryAfter != null) h['retry-after'] = String(extra.retryAfter)
    if (extra.shouldRetry != null) h['x-should-retry'] = String(extra.shouldRetry)
    var type = extra.type || TYPE_BY_STATUS[status] || (status >= 500 ? 'api_error' : 'invalid_request_error')
    var body = { type: 'error', error: { type: type, message: message || MSG_BY_STATUS[status] || 'Error' }, request_id: rid }
    if (extra.errorCode) body.error.details = { error_code: extra.errorCode }
    return APIError.generate(status, body, undefined, new Headers(h))
  }
  function bad(msg) { return apiErr(400, msg) }

  /* ---------- so‘rovni tekshirish (400) ---------- */
  function blocksOf(content) { return typeof content === 'string' ? [{ type: 'text', text: content }] : Array.isArray(content) ? content : [] }
  function textOf(content) { return blocksOf(content).filter(function (b) { return b && b.type === 'text' }).map(function (b) { return b.text }).join('\n') }
  function strictObjects(schema, path, out) {
    if (!schema || typeof schema !== 'object') return
    if (schema.type === 'object' || schema.properties) {
      if (schema.additionalProperties !== false) out.push(path || '(root)')
    }
    var kids = []
    if (schema.properties) Object.keys(schema.properties).forEach(function (k) { kids.push([schema.properties[k], path + '.properties.' + k]) })
    if (schema.items) kids.push([schema.items, path + '.items']);
    ['anyOf', 'oneOf', 'allOf'].forEach(function (k) { (schema[k] || []).forEach(function (s, i) { kids.push([s, path + '.' + k + '.' + i]) }) })
    if (schema.$defs) Object.keys(schema.$defs).forEach(function (k) { kids.push([schema.$defs[k], path + '.$defs.' + k]) })
    kids.forEach(function (k) { strictObjects(k[0], k[1], out) })
  }
  function validate(p) {
    if (!p || typeof p !== 'object') throw bad('Request body must be a JSON object')
    ;['temperature', 'top_p', 'top_k'].forEach(function (k) {
      if (k in p) throw bad(k + ': This parameter is not supported in API version 2026-10-21. Remove it from the request.')
    })
    Object.keys(p).forEach(function (k) { if (KNOWN.indexOf(k) < 0) throw bad(k + ': Extra inputs are not permitted') })
    if (!p.model) throw bad('model: Field required')
    var M = MODELS[p.model]
    if (!M) throw apiErr(404, 'model: ' + p.model)
    if (p.max_tokens == null) throw bad('max_tokens: Field required')
    if (typeof p.max_tokens !== 'number' || p.max_tokens < 0 || p.max_tokens % 1) throw bad('max_tokens: Input should be a valid integer')
    if (p.max_tokens > MAX_OUT) throw bad('max_tokens: ' + p.max_tokens + ' > ' + MAX_OUT + ', which is the maximum allowed number of output tokens for ' + p.model)
    if (!Array.isArray(p.messages)) throw bad('messages: Field required')
    if (!p.messages.length) throw bad('messages: at least one message is required')
    if (p.system != null && typeof p.system !== 'string' && !Array.isArray(p.system)) throw bad('system: Input should be a valid string or list of text blocks')
    var tools = p.tools || []
    var names = {}
    tools.forEach(function (t, i) {
      if (t.type && t.type !== 'custom') return
      if (!t.name || !/^[a-zA-Z0-9_-]{1,128}$/.test(t.name)) throw bad('tools.' + i + '.custom.name: String should match pattern \'^[a-zA-Z0-9_-]{1,128}$\'')
      if (names[t.name]) throw bad('tools: Tool names must be unique.')
      names[t.name] = 1
      if (!t.input_schema || t.input_schema.type !== 'object') throw bad('tools.' + i + '.custom.input_schema.type: Input should be \'object\'')
      if (t.strict) {
        var miss = []; strictObjects(t.input_schema, '', miss)
        if (miss.length) throw bad('tools.' + i + '.custom: For strict tools, \'additionalProperties\' must be explicitly set to false on every object in input_schema (' + miss[0] + ')')
      }
    })
    var tc = p.tool_choice
    if (tc) {
      if (['auto', 'any', 'tool', 'none'].indexOf(tc.type) < 0) throw bad('tool_choice.type: Input should be \'auto\', \'any\', \'tool\' or \'none\'')
      if ((tc.type === 'any' || tc.type === 'tool') && M.noForced) throw bad('tool_choice: type "tool" and "any" are not supported for this model.')
      if (tc.type === 'tool' && !names[tc.name]) throw bad('tool_choice.name: Tool \'' + tc.name + '\' not found in tools')
    }
    var th = p.thinking
    var eff = (p.output_config || {}).effort
    var hi = eff === 'xhigh' || eff === 'max'
    var useCtl = ' Use "thinking.type.adaptive" and "output_config.effort" to control thinking behavior.'
    if (th) {
      if (['adaptive', 'enabled', 'disabled', 'between_tools'].indexOf(th.type) < 0) throw bad('thinking.type: Input should be \'adaptive\', \'enabled\', \'disabled\' or \'between_tools\'')
      if (th.type === 'enabled' && M.gen5) throw bad('"thinking.type.enabled" is not supported for this model.' + useCtl)
      if (th.type === 'adaptive' && M.noAdaptive) throw bad('"thinking.type.adaptive" is not supported for this model. Use "thinking.type.enabled" with "budget_tokens".')
      if (th.type === 'disabled' && M.noDisable) throw bad('"thinking.type.disabled" is not supported for this model.' + useCtl)
      if (th.type === 'disabled' && M.disableHigh && hi) throw bad('"thinking.type.disabled" is supported only with effort "high" or below.')
      if (th.type === 'between_tools' && !M.betweenTools) throw bad('"thinking.type.between_tools" is not supported for this model.')
      if (th.type === 'between_tools' && hi) throw bad('"thinking.type.between_tools" is supported only with effort "high" or below.')
      if (th.display != null && (th.type === 'disabled' || th.type === 'between_tools')) throw bad('thinking.display: not allowed when thinking.type is "' + th.type + '"')
      if (th.display != null && ['summarized', 'omitted'].indexOf(th.display) < 0) throw bad('thinking.display: Input should be \'summarized\' or \'omitted\'')
      if (th.type === 'enabled') {
        if (!(th.budget_tokens >= 1024)) throw bad('thinking.enabled.budget_tokens: Input should be greater than or equal to 1024')
        if (th.budget_tokens >= p.max_tokens) throw bad('`max_tokens` must be greater than `thinking.budget_tokens`.')
      }
    }
    var oc = p.output_config || {}
    if (oc.effort != null && EFFORTS.indexOf(oc.effort) < 0) throw bad('output_config.effort: Input should be \'low\', \'medium\', \'high\', \'xhigh\' or \'max\'')
    if (oc.format) {
      if (oc.format.type !== 'json_schema' || !oc.format.schema) throw bad('output_config.format: expected {"type": "json_schema", "schema": {...}}')
      var miss2 = []; strictObjects(oc.format.schema, '', miss2)
      if (miss2.length) throw bad('output_config.format.schema: For \'object\' type, \'additionalProperties\' must be explicitly set to false (' + miss2[0] + ')')
    }
    // structured outputs limitlari: strict asboblar ≤ 20, ixtiyoriy parametrlar ≤ 24 (strict + format sxemalarida)
    var strictTools = tools.filter(function (t) { return t.strict })
    if (strictTools.length > 20) throw bad('tools: at most 20 tools may set "strict": true (got ' + strictTools.length + ')')
    var optional = 0
    function countOpt(sch) {
      if (!sch || typeof sch !== 'object') return
      if (sch.properties) {
        var req = sch.required || []
        Object.keys(sch.properties).forEach(function (k) { if (req.indexOf(k) < 0) optional++; countOpt(sch.properties[k]) })
      }
      if (sch.items) countOpt(sch.items);
      ['anyOf', 'oneOf', 'allOf'].forEach(function (k) { (sch[k] || []).forEach(countOpt) })
      if (sch.$defs) Object.keys(sch.$defs).forEach(function (k) { countOpt(sch.$defs[k]) })
    }
    strictTools.forEach(function (t) { countOpt(t.input_schema) })
    if (oc.format) countOpt(oc.format.schema)
    if (optional > 24) throw bad('Schema is too complex for compilation. (' + optional + ' optional parameters; the limit is 24)')
    var hasToolBlocks = false
    p.messages.forEach(function (m, i) {
      if (!m || ['user', 'assistant', 'system'].indexOf(m.role) < 0) throw bad('messages.' + i + '.role: Input should be \'user\', \'assistant\' or \'system\'')
      if (m.content == null || (typeof m.content !== 'string' && !Array.isArray(m.content))) throw bad('messages.' + i + '.content: Field required')
      if (m.content === '' || (Array.isArray(m.content) && !m.content.length && i !== p.messages.length - 1)) throw bad('messages.' + i + ': all messages must have non-empty content except for the optional final assistant message')
      var bl = blocksOf(m.content)
      bl.forEach(function (b, k) {
        if (!b || typeof b !== 'object' || !b.type) throw bad('messages.' + i + '.content.' + k + ': Input should be a valid content block')
        if (b.type === 'text' && typeof b.text !== 'string') throw bad('messages.' + i + '.content.' + k + '.text: Field required')
        if (b.type === 'text' && !b.text.length) throw bad('messages: text content blocks must be non-empty')
        if (b.type === 'tool_use' || b.type === 'tool_result') hasToolBlocks = true
        if (b.type === 'tool_use' && m.role !== 'assistant') throw bad('messages.' + i + '.content.' + k + ': tool_use blocks can only appear in assistant messages')
        if (b.type === 'tool_result' && m.role !== 'user') throw bad('messages.' + i + '.content.' + k + ': tool_result blocks can only appear in user messages')
      })
      if (m.role === 'user') {
        var results = bl.filter(function (b) { return b.type === 'tool_result' })
        if (results.length) {
          var prev = p.messages[i - 1]
          var ids = prev && prev.role === 'assistant' ? blocksOf(prev.content).filter(function (b) { return b.type === 'tool_use' }).map(function (b) { return b.id }) : []
          results.forEach(function (r, k) {
            if (ids.indexOf(r.tool_use_id) < 0) throw bad('messages.' + i + '.content.' + k + ': unexpected `tool_use_id` found in `tool_result` blocks: ' + r.tool_use_id + '. Each `tool_result` block must have a corresponding `tool_use` block in the previous message.')
          })
          var firstOther = bl.findIndex(function (b) { return b.type !== 'tool_result' })
          var lastRes = bl.map(function (b) { return b.type }).lastIndexOf('tool_result')
          if (firstOther >= 0 && firstOther < lastRes) throw bad('messages.' + i + ': `tool_result` blocks must come first in the user message content, before any other blocks.')
        }
      }
      if (m.role === 'assistant' && i < p.messages.length - 1) {
        var uses = bl.filter(function (b) { return b.type === 'tool_use' }).map(function (b) { return b.id })
        if (uses.length) {
          var nx = p.messages[i + 1]
          var got = nx && nx.role === 'user' ? blocksOf(nx.content).filter(function (b) { return b.type === 'tool_result' }).map(function (b) { return b.tool_use_id }) : []
          var missing = uses.filter(function (id) { return got.indexOf(id) < 0 })
          if (missing.length) throw bad('messages.' + (i + 1) + ': `tool_use` ids were found without `tool_result` blocks immediately after: ' + missing.join(', ') + '. Each `tool_use` block must have a corresponding `tool_result` block in the next message.')
        }
      }
    })
    if (hasToolBlocks && !tools.length) throw bad('Requests which include `tool_use` or `tool_result` blocks must define tools.')
    if (oc.format) {
      var cites = false
      p.messages.forEach(function (m) { blocksOf(m.content).forEach(function (b) {
        if ((b.type === 'document' || b.type === 'search_result') && b.citations && b.citations.enabled) cites = true
        if (b.type === 'tool_result' && Array.isArray(b.content)) b.content.forEach(function (x) { if (x.type === 'search_result' && x.citations && x.citations.enabled) cites = true })
      }) })
      if (cites) throw bad('Citations cannot be used together with structured outputs (output_config.format).')
    }
    p.messages.forEach(function (m, i) {
      if (m.role === 'assistant') blocksOf(m.content).forEach(function (b) { if (b.type === 'document') throw bad('messages.' + i + ': `document` blocks are not allowed in assistant messages.') })
      if (m.role === 'user') blocksOf(m.content).forEach(function (b) { if (b.type === 'text' && Array.isArray(b.citations) && b.citations.length) throw bad('messages.' + i + ': `text` blocks with `citations` are not allowed in user messages in API version 2026-10-21.') })
    })
    var last = p.messages[p.messages.length - 1]
    if (last.role === 'assistant' && !M.prefill) throw bad('This model does not support assistant message prefill. The conversation must end with a user message.')
    return M
  }

  /* ---------- tokenlar va prompt-kesh ---------- */
  function blockTok(b) {
    if (!b) return 0
    switch (b.type) {
      case 'text': return tok(b.text)
      case 'image': return 1600
      case 'document': return b.source && b.source.data ? tok(b.source.data) : 1600
      case 'tool_use': return tok(b.name) + tok(JSON.stringify(b.input || {})) + 4
      case 'tool_result': return 4 + (typeof b.content === 'string' ? tok(b.content) : (b.content || []).reduce(function (s, x) { return s + blockTok(x) }, 0))
      case 'thinking': return tok(b.thinking)
      default: return tok(JSON.stringify(b))
    }
  }
  function keyOf(b) { var c = Object.assign({}, b); delete c.cache_control; return JSON.stringify(c) }
  function segments(p) {
    var segs = [{ tokens: 7, key: 'base', cc: null }]
    var tools = p.tools || []
    tools.forEach(function (t, i) { segs.push({ tokens: tok(JSON.stringify({ name: t.name, description: t.description, input_schema: t.input_schema })) + (i === 0 ? 286 : 0), key: 'tool:' + keyOf(t), cc: t.cache_control || null }) })
    blocksOf(p.system).forEach(function (b) { segs.push({ tokens: tok(b.text), key: 'sys:' + keyOf(b), cc: b.cache_control || null }) })
    p.messages.forEach(function (m, i) {
      var bl = blocksOf(m.content)
      bl.forEach(function (b, k) { segs.push({ tokens: blockTok(b) + (k === 0 ? 3 : 0), key: m.role + ':' + keyOf(b), cc: b.cache_control || null, msg: i }) })
    })
    return segs
  }
  function countInput(p) { return segments(p).reduce(function (s, x) { return s + x.tokens }, 0) }
  function ttlMs(cc) { return cc && cc.ttl === '1h' ? 3600000 : 300000 }
  function cacheUsage(p, M) {
    var segs = segments(p)
    var bps = []
    segs.forEach(function (s, i) { if (s.cc) bps.push({ i: i, cc: s.cc }) })
    if (p.cache_control) {
      var lastI = segs.length - 1
      var ex = bps.find(function (b) { return b.i === lastI })
      if (ex && (ex.cc.ttl || '5m') !== (p.cache_control.ttl || '5m')) throw bad('cache_control: the last block already has a cache_control with a different ttl')
      if (!ex) {
        if (bps.length >= 4) throw bad('A maximum of 4 blocks with cache_control may be provided. Found 5.')
        bps.push({ i: lastI, cc: p.cache_control })
      }
    }
    if (bps.length > 4) throw bad('A maximum of 4 blocks with cache_control may be provided. Found ' + bps.length + '.')
    var keys = [], toks = [], acc = '', sum = 0
    segs.forEach(function (s) { acc = hash(acc + '|' + s.key) + acc.length; keys.push(p.model + ':' + acc); sum += s.tokens; toks.push(sum) })
    var now = Date.now(), min = M.minCache || 512
    var read = 0, readIdx = -1
    bps.forEach(function (bp) {
      for (var j = bp.i; j >= Math.max(0, bp.i - 19); j--) {
        var e = S.cache.get(keys[j])
        if (e && e.exp > now) {
          if (toks[j] > read) { read = toks[j]; readIdx = j }
          e.exp = now + e.ttl
          break
        }
      }
    })
    var created = 0, c5 = 0, c1 = 0, covered = read
    bps.forEach(function (bp) {
      if (bp.i <= readIdx || toks[bp.i] < min) return
      var e = S.cache.get(keys[bp.i])
      if (e && e.exp > now) return
      var ttl = ttlMs(bp.cc)
      S.cache.set(keys[bp.i], { exp: now + ttl, ttl: ttl })
      var add = toks[bp.i] - covered
      covered = toks[bp.i]
      created += add
      if (ttl > 300000) c1 += add; else c5 += add
    })
    return { total: sum, read: read, created: created, c5: c5, c1: c1, input: sum - read - created }
  }

  /* ---------- javobni yasash ---------- */
  function lastUserText(p) {
    for (var i = p.messages.length - 1; i >= 0; i--) if (p.messages[i].role === 'user') { var t = textOf(p.messages[i].content); if (t) return t }
    return ''
  }
  function toolResults(p) {
    var m = p.messages[p.messages.length - 1]
    if (!m || m.role !== 'user') return []
    return blocksOf(m.content).filter(function (b) { return b.type === 'tool_result' }).map(function (b) {
      return { tool_use_id: b.tool_use_id, content: typeof b.content === 'string' ? b.content : textOf(b.content || []), is_error: !!b.is_error }
    })
  }
  function ctxFor(p) {
    return {
      n: S.ok + 1, call: S.calls, model: p.model,
      lastUser: lastUserText(p), toolResults: toolResults(p),
      system: typeof p.system === 'string' ? p.system : textOf(p.system || []),
      tools: (p.tools || []).map(function (t) { return t.name }),
      messages: p.messages, req: p,
    }
  }
  function pickReply(p) {
    if (S.queue.length) return S.queue.shift()
    if (S.handler) return S.handler(clone(p), ctxFor(p))
    return 'Bu o‘quv (mock) javob. Savolingiz: “' + lastUserText(p).slice(0, 80) + '”'
  }
  function normalize(r) {
    if (r == null) r = ''
    if (typeof r !== 'object') r = { text: String(r) }
    var o = Object.assign({}, r)
    if (o.json !== undefined) o.text = JSON.stringify(o.json)
    var calls = []
    if (o.tool) calls.push({ name: o.tool, input: o.input || {} })
    ;(o.tools || []).forEach(function (t) { calls.push({ name: t.name || t.tool, input: t.input || {} }) })
    o.calls = calls
    return o
  }
  function buildMessage(p, M, spec) {
    var r = normalize(spec)
    var th = p.thinking || {}
    var oc = p.output_config || {}
    var effort = oc.effort || M.effort || 'high'
    var forced = p.tool_choice && (p.tool_choice.type === 'any' || p.tool_choice.type === 'tool')
    var thinkingOn = r.thinking !== false && !forced && (th.type ? th.type === 'adaptive' || th.type === 'enabled' : !!M.gen5)
    var display = th.display || 'omitted'
    var content = [], stop = 'end_turn', stopSeq = null, stopDetails = null
    var thinkTok = 0
    if (r.content) { content = clone(r.content); stop = r.stop_reason || 'end_turn' }
    else {
      if (thinkingOn) {
        thinkTok = r.thinkingTokens != null ? r.thinkingTokens : THINK_TOK[effort] || 48
        content.push({ type: 'thinking', thinking: display === 'summarized' ? (typeof r.thinking === 'string' ? r.thinking : 'Savolni qismlarga ajrataman va javobni tekshiraman.') : '', signature: 'sig_' + hash(JSON.stringify(p.messages).slice(-200) + S.ok) + hash(String(S.ids)) })
      }
      if (r.refusal) {
        stop = 'refusal'
        stopDetails = { type: 'refusal', category: typeof r.refusal === 'string' ? r.refusal : null, explanation: r.explanation || null }
        if (r.text) content.push({ type: 'text', text: r.text })
      } else {
        var calls = r.calls
        var tcType = p.tool_choice && p.tool_choice.type
        if (calls.length && tcType === 'none') calls = []
        if (calls.length && !(p.tools || []).length) throw new Error('llm (mock): javob tool_use qaytaryapti, lekin so‘rovda tools yo‘q — mashq sozlamasini tekshiring')
        var text = r.text != null ? String(r.text) : calls.length ? '' : ''
        if (!calls.length && !text) text = '…'
        var seqs = p.stop_sequences || []
        if (text && seqs.length) {
          var best = -1, which = null
          seqs.forEach(function (s) { var k = text.indexOf(s); if (k >= 0 && (best < 0 || k < best)) { best = k; which = s } })
          if (best >= 0) { text = text.slice(0, best); stop = 'stop_sequence'; stopSeq = which; calls = [] }
        }
        if (text) content.push({ type: 'text', text: text })
        calls.forEach(function (c) { content.push({ type: 'tool_use', id: nextId('toolu_'), name: c.name, input: clone(c.input) }) })
        if (calls.length) stop = 'tool_use'
        else if (r.stop) stop = r.stop
      }
    }
    // max_tokens
    var outTok = thinkTok + content.reduce(function (s, b) { return s + (b.type === 'thinking' ? 0 : blockTok(b)) }, 0)
    if (p.max_tokens === 0) { content = []; outTok = 0; thinkTok = 0; stop = 'max_tokens' }
    else if (outTok > p.max_tokens) {
      var budget = p.max_tokens - thinkTok
      var kept = []
      content.forEach(function (b) {
        if (b.type === 'thinking') { if (budget >= 0) kept.push(b); return }
        if (budget <= 0) return
        if (b.type === 'text') { var t = tok(b.text); if (t <= budget) { kept.push(b); budget -= t } else { kept.push({ type: 'text', text: b.text.slice(0, budget * 4) }); budget = 0 } }
        else budget = 0 // tugallanmagan tool_use tashlanadi
      })
      if (thinkTok > p.max_tokens) { thinkTok = p.max_tokens; kept = [] }
      content = kept; outTok = p.max_tokens; stop = 'max_tokens'; stopSeq = null
    }
    var cu = cacheUsage(p, M)
    S.ok++
    var msg = {
      id: nextId('msg_'), type: 'message', role: 'assistant', model: p.model, content: content,
      stop_reason: stop, stop_sequence: stopSeq, stop_details: stopDetails,
      usage: {
        input_tokens: cu.input, output_tokens: outTok,
        cache_creation_input_tokens: cu.created, cache_read_input_tokens: cu.read,
        cache_creation: { ephemeral_5m_input_tokens: cu.c5, ephemeral_1h_input_tokens: cu.c1 },
        output_tokens_details: { thinking_tokens: thinkTok },
        server_tool_use: null, service_tier: 'standard', speed: p.speed || 'standard', inference_geo: 'global',
      },
      container: null, diagnostics: null,
    }
    if (r.streamError) Object.defineProperty(msg, '__streamError', { value: r.streamError })
    if (r.delay) Object.defineProperty(msg, '__delay', { value: r.delay })
    return msg
  }

  /* ---------- HTTP urinish + qayta urinishlar ---------- */
  function retryable(e) {
    if (e instanceof APIConnectionError) return true
    var h = e.headers && e.headers.get && e.headers.get('x-should-retry')
    if (h === 'true') return true
    if (h === 'false') return false
    return e.status === 408 || e.status === 409 || e.status === 429 || e.status >= 500
  }
  function attempt(client, p, opts) {
    S.calls++
    if (S.calls > 300) throw new Error('llm (mock): 300 dan ortiq so‘rov — cheksiz sikl bo‘lishi mumkin (llm.reset() hisoblagichni nollaydi)')
    S.requests.push(clone(p))
    if (opts && opts.signal && opts.signal.aborted) throw new APIUserAbortError()
    var f = S.fails[0]
    if (f) {
      if (--f.times <= 0) S.fails.shift()
      if (f.status === 'connection') throw new APIConnectionError()
      if (f.status === 'timeout') throw new APIConnectionTimeoutError()
      throw apiErr(f.status, f.message, f)
    }
    if (!client.apiKey) throw apiErr(401, 'x-api-key header is required')
    var M = validate(p)
    var msg = buildMessage(p, M, pickReply(p))
    var timeout = (opts && opts.timeout) || client.timeout
    if (msg.__delay && msg.__delay > timeout) throw new APIConnectionTimeoutError()
    return msg
  }
  async function withRetries(client, p, opts) {
    var max = opts && opts.maxRetries != null ? opts.maxRetries : client.maxRetries
    var left = max
    for (;;) {
      await macro()
      try { return attempt(client, p, opts) } catch (e) {
        if (!(e instanceof APIError) || e instanceof APIUserAbortError || !left || !retryable(e)) throw e
        var ms = undefined
        var ra = e.headers && e.headers.get && e.headers.get('retry-after')
        if (ra && !isNaN(parseFloat(ra))) ms = parseFloat(ra) * 1000
        if (!(ms > 0)) { var n = max - left; ms = Math.min(0.5 * Math.pow(2, n), 8) * 1000 }
        S.sleeps.push(ms)
        left--
        await realSleep(Math.min(ms / 100, 30))
      }
    }
  }
  function withRequestId(m) { Object.defineProperty(m, '_request_id', { value: nextId('req_'), enumerable: false }); return m }

  /* ---------- oqim (SSE hodisalari) ---------- */
  function chunksOf(text, n) { var out = [], re = new RegExp('[\\s\\S]{1,' + n + '}(?=\\s|$)|[\\s\\S]{1,' + n + '}', 'g'), m; while ((m = re.exec(text))) out.push(m[0]); return out.length ? out : [''] }
  function eventsFor(msg) {
    var ev = []
    var start = Object.assign({}, msg, { content: [], stop_reason: null, stop_sequence: null, stop_details: null, usage: Object.assign({}, msg.usage, { output_tokens: 1 }) })
    ev.push({ type: 'message_start', message: start })
    msg.content.forEach(function (b, i) {
      if (b.type === 'text') {
        ev.push({ type: 'content_block_start', index: i, content_block: { type: 'text', text: '' } })
        chunksOf(b.text, 12).forEach(function (c) { ev.push({ type: 'content_block_delta', index: i, delta: { type: 'text_delta', text: c } }) })
      } else if (b.type === 'tool_use') {
        ev.push({ type: 'content_block_start', index: i, content_block: { type: 'tool_use', id: b.id, name: b.name, input: {} } })
        var js = JSON.stringify(b.input)
        for (var k = 0; k < js.length; k += 10) ev.push({ type: 'content_block_delta', index: i, delta: { type: 'input_json_delta', partial_json: js.slice(k, k + 10) } })
      } else if (b.type === 'thinking') {
        ev.push({ type: 'content_block_start', index: i, content_block: { type: 'thinking', thinking: '', signature: '' } })
        if (b.thinking) chunksOf(b.thinking, 16).forEach(function (c) { ev.push({ type: 'content_block_delta', index: i, delta: { type: 'thinking_delta', thinking: c } }) })
        ev.push({ type: 'content_block_delta', index: i, delta: { type: 'signature_delta', signature: b.signature } })
      } else {
        ev.push({ type: 'content_block_start', index: i, content_block: b })
      }
      ev.push({ type: 'content_block_stop', index: i })
    })
    ev.push({ type: 'message_delta', delta: { stop_reason: msg.stop_reason, stop_sequence: msg.stop_sequence, stop_details: msg.stop_details }, usage: { output_tokens: msg.usage.output_tokens, input_tokens: msg.usage.input_tokens, cache_creation_input_tokens: msg.usage.cache_creation_input_tokens, cache_read_input_tokens: msg.usage.cache_read_input_tokens } })
    ev.push({ type: 'message_stop' })
    return ev
  }
  function makeRawStream(msg, controller) {
    var ev = eventsFor(msg)
    var se = msg.__streamError
    var iter = {
      controller: controller,
      [Symbol.asyncIterator]: async function* () {
        var deltas = 0
        for (var i = 0; i < ev.length; i++) {
          await tick()
          if (controller.signal.aborted) throw new APIUserAbortError()
          if (se && ev[i].type === 'content_block_delta' && deltas++ >= (se.after || 0)) {
            var type = se.type || 'overloaded_error'
            var e = new APIError(undefined, { type: 'error', error: { type: type, message: se.message || 'Overloaded' } }, undefined, undefined)
            e.type = type
            throw e
          }
          yield ev[i]
        }
      },
    }
    return iter
  }

  function apiPromise(pr) {
    pr.catch(function () {})
    var out = {
      then: function (a, b) { return pr.then(a, b) },
      catch: function (b) { return pr.catch(b) },
      finally: function (f) { return pr.finally(f) },
      withResponse: function () { return pr.then(function (d) { return { data: d, request_id: d && d._request_id, response: { status: 200, headers: new Headers({ 'request-id': (d && d._request_id) || '' }) } } }) },
      asResponse: function () { return pr.then(function (d) { return { status: 200, headers: new Headers({ 'request-id': (d && d._request_id) || '' }) } }) },
    }
    out[Symbol.toStringTag] = 'Promise'
    return out
  }

  /* ---------- MessageStream ---------- */
  function partialJson(s) {
    try { return JSON.parse(s) } catch (e) {}
    // yopilmagan qavs/qo‘shtirnoqlarni yopib ko‘ramiz
    var st = [], inStr = false, esc = false
    for (var i = 0; i < s.length; i++) {
      var c = s[i]
      if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue }
      if (c === '"') inStr = true; else if (c === '{') st.push('}'); else if (c === '[') st.push(']'); else if (c === '}' || c === ']') st.pop()
    }
    var t = s + (inStr ? '"' : '')
    t = t.replace(/[,:]\s*$/, '').replace(/,\s*"[^"]*"$/, '')
    try { return JSON.parse(t + st.reverse().join('')) } catch (e) { return {} }
  }
  class MessageStream {
    constructor(client, params, opts) {
      this.messages = (params.messages || []).slice()
      this.receivedMessages = []
      this.controller = new AbortController()
      if (opts && opts.signal) { var self0 = this; opts.signal.addEventListener('abort', function () { self0.controller.abort() }) }
      this._l = {}
      this._q = []; this._w = []
      this._snap = null
      this.ended = false; this.errored = false; this.aborted = false
      var self = this
      this._final = new Promise(function (res, rej) { self._res = res; self._rej = rej })
      this._final.catch(function () {})
      this._run(client, params, opts)
    }
    on(ev, fn) { (this._l[ev] = this._l[ev] || []).push({ fn: fn }); return this }
    once(ev, fn) { (this._l[ev] = this._l[ev] || []).push({ fn: fn, once: true }); return this }
    off(ev, fn) { this._l[ev] = (this._l[ev] || []).filter(function (x) { return x.fn !== fn }); return this }
    emitted(ev) { var self = this; return new Promise(function (res, rej) { if (ev !== 'error') self.once('error', rej); self.once(ev, function (a) { res(a) }) }) }
    _emit(ev) {
      var args = Array.prototype.slice.call(arguments, 1)
      var ls = this._l[ev] || []
      this._l[ev] = ls.filter(function (x) { return !x.once })
      ls.forEach(function (x) { x.fn.apply(null, args) })
    }
    get currentMessage() { return this._snap }
    abort() { this.controller.abort() }
    done() { return this._final.then(function () {}) }
    finalMessage() { return this._final }
    finalText() {
      return this._final.then(function (m) {
        var t = m.content.filter(function (b) { return b.type === 'text' }).map(function (b) { return b.text })
        if (!t.length) throw new AnthropicError('stream ended without producing a content block with type=text')
        return t.join(' ')
      })
    }
    _push(e) { if (this._w.length) this._w.shift()({ value: e, done: false }); else this._q.push(e) }
    _close() { var w = this._w; this._w = []; w.forEach(function (r) { r({ value: undefined, done: true }) }) }
    [Symbol.asyncIterator]() {
      var self = this
      return {
        next: function () {
          if (self._q.length) return Promise.resolve({ value: self._q.shift(), done: false })
          if (self.ended) return self._err ? Promise.reject(self._err) : Promise.resolve({ value: undefined, done: true })
          return new Promise(function (r, j) { self._w.push(function (x) { if (self._err && x.done) j(self._err); else r(x) }) })
        },
        return: function () { self.abort(); return Promise.resolve({ value: undefined, done: true }) },
      }
    }
    _accumulate(e) {
      var s = this._snap
      if (e.type === 'message_start') { this._snap = s = clone(e.message); s.content = []; return }
      if (!s) return
      if (e.type === 'content_block_start') { var b = clone(e.content_block); if (b.type === 'tool_use') Object.defineProperty(b, '__json', { value: '', writable: true }); s.content[e.index] = b }
      else if (e.type === 'content_block_delta') {
        var cb = s.content[e.index], d = e.delta
        if (d.type === 'text_delta') { cb.text += d.text; this._emit('text', d.text, cb.text) }
        else if (d.type === 'input_json_delta') { cb.__json += d.partial_json; cb.input = partialJson(cb.__json); this._emit('inputJson', d.partial_json, cb.input) }
        else if (d.type === 'thinking_delta') { cb.thinking += d.thinking; this._emit('thinking', d.thinking, cb.thinking) }
        else if (d.type === 'signature_delta') { cb.signature = d.signature; this._emit('signature', d.signature) }
      } else if (e.type === 'content_block_stop') this._emit('contentBlock', s.content[e.index])
      else if (e.type === 'message_delta') {
        s.stop_reason = e.delta.stop_reason; s.stop_sequence = e.delta.stop_sequence; s.stop_details = e.delta.stop_details
        s.usage.output_tokens = e.usage.output_tokens
      }
    }
    async _run(client, params, opts) {
      try {
        await tick()
        var msg = await withRetries(client, Object.assign({}, params, { stream: true }), Object.assign({}, opts, { signal: this.controller.signal }))
        this._emit('connect')
        var raw = makeRawStream(msg, this.controller)
        for await (var e of raw) {
          this._accumulate(e)
          this._emit('streamEvent', e, this._snap)
          this._push(e)
          if (e.type === 'message_stop') {
            var fin = this._snap
            if (params.output_config && params.output_config.format && params.output_config.format.parse) attachParsed(fin, params)
            this.receivedMessages.push(fin); this.messages.push({ role: 'assistant', content: fin.content })
            this._emit('message', fin)
          }
        }
        var final = this.receivedMessages[this.receivedMessages.length - 1]
        withRequestId(final)
        this.ended = true
        this._emit('finalMessage', final)
        this._res(final)
      } catch (err) {
        this.ended = true; this.errored = true
        if (err instanceof APIUserAbortError || this.controller.signal.aborted) { this.aborted = true; err = err instanceof APIUserAbortError ? err : new APIUserAbortError(); this._emit('abort', err) }
        this._err = err
        if ((this._l.error || []).length) this._emit('error', err)
        this._rej(err)
      }
      this._close()
      this._emit('end')
    }
  }

  /* ---------- structured outputs ---------- */
  var FORMATS = { 'date-time': 1, time: 1, date: 1, duration: 1, email: 1, hostname: 1, uri: 1, ipv4: 1, ipv6: 1, uuid: 1 }
  function pop(o, k) { var v = o[k]; delete o[k]; return v }
  function isPrim(v) { return v === null || typeof v !== 'object' }
  function transformSchema(js) {
    var out = {}
    var defs = pop(js, '$defs')
    if (defs !== undefined) { out.$defs = {}; Object.keys(defs).forEach(function (k) { out.$defs[k] = transformSchema(defs[k]) }) }
    var ref = pop(js, '$ref')
    if (ref !== undefined) { out.$ref = ref; return out }
    if (Array.isArray(js.enum) && js.enum.length && js.enum.every(isPrim)) out.enum = pop(js, 'enum')
    if (js.const !== undefined && isPrim(js.const)) out.const = pop(js, 'const')
    var lit = 'enum' in out || 'const' in out
    var declared = pop(js, 'type'), type = lit ? undefined : declared
    var anyOf = pop(js, 'anyOf'), oneOf = pop(js, 'oneOf'), allOf = pop(js, 'allOf')
    pop(js, '$schema')
    if (Array.isArray(anyOf)) out.anyOf = anyOf.map(transformSchema)
    else if (Array.isArray(oneOf)) out.anyOf = oneOf.map(transformSchema)
    else if (Array.isArray(allOf)) out.allOf = allOf.map(transformSchema)
    else if (!lit) { if (type === undefined) throw new Error('JSON schema must have a type defined if anyOf/oneOf/allOf/enum/const are not used'); out.type = type }
    var d = pop(js, 'description'); if (d !== undefined) out.description = d
    var t = pop(js, 'title'); if (t !== undefined) out.title = t
    if (type === 'object') {
      var props = pop(js, 'properties') || {}
      out.properties = {}; Object.keys(props).forEach(function (k) { out.properties[k] = transformSchema(props[k]) })
      pop(js, 'additionalProperties'); out.additionalProperties = false
      var req = pop(js, 'required'); if (req !== undefined) out.required = req
    } else if (type === 'string') {
      var f = pop(js, 'format'); if (f !== undefined) { if (FORMATS[f]) out.format = f; else js.format = f }
    } else if (type === 'array') {
      var it = pop(js, 'items'); if (it !== undefined) out.items = transformSchema(it)
      var mi = pop(js, 'minItems'); if (mi !== undefined) { if (mi === 0 || mi === 1) out.minItems = mi; else js.minItems = mi }
    }
    var rest = Object.keys(js)
    if (rest.length) out.description = (out.description ? out.description + '\n\n' : '') + '{' + rest.map(function (k) { return k + ': ' + JSON.stringify(js[k]) }).join(', ') + '}'
    return out
  }
  function zodOutputFormat(schema) {
    var Z = window.__zod || window.z
    if (!Z || !Z.toJSONSchema) throw new Error('zodOutputFormat: zod topilmadi (import { z } from \'zod\')')
    var js = transformSchema(clone(Z.toJSONSchema(schema, { reused: 'ref' })))
    return {
      type: 'json_schema', schema: js,
      parse: function (content) {
        var parsed
        try { parsed = JSON.parse(content) } catch (e) { throw new AnthropicError('Failed to parse structured output as JSON: ' + e.message) }
        var r = schema.safeParse(parsed)
        if (!r.success) {
          var iss = r.error.issues.slice(0, 5).map(function (i) { return '  - ' + i.path.join('.') + ': ' + i.message }).join('\n')
          throw new AnthropicError('Failed to parse structured output: ' + r.error.message + '\nValidation issues:\n' + iss)
        }
        return r.data
      },
    }
  }
  function attachParsed(msg, params) {
    var fmt = params.output_config && params.output_config.format
    var first = null
    msg.content.forEach(function (b) {
      if (b.type !== 'text') return
      var v = null
      if (fmt && fmt.type === 'json_schema') {
        try { v = fmt.parse ? fmt.parse(b.text) : JSON.parse(b.text) } catch (e) { if (e instanceof AnthropicError) throw e; throw new AnthropicError('Failed to parse structured output: ' + e) }
      }
      Object.defineProperty(b, 'parsed_output', { value: v, enumerable: false })
      if (first === null) first = v
    })
    Object.defineProperty(msg, 'parsed_output', { value: first, enumerable: false, configurable: true })
    return msg
  }
  function wire(p) {
    // `parse` funksiyasi tarmoqqa ketmaydi (SDK ham faqat type+schema yuboradi)
    if (!p || !p.output_config || !p.output_config.format || !p.output_config.format.parse) return p
    var q = Object.assign({}, p, { output_config: Object.assign({}, p.output_config, { format: { type: p.output_config.format.type, schema: p.output_config.format.schema } }) })
    return q
  }

  /* ---------- klient ---------- */
  class Messages {
    constructor(client) { this._client = client; this.batches = { create: function () { return Promise.reject(new AnthropicError('O‘quv sandbox’da Message Batches API yo‘q')) } } }
    create(params, opts) {
      var c = this._client
      if (params && !params.stream && typeof params.max_tokens === 'number' && params.max_tokens > 21333) {
        return apiPromise(Promise.reject(new AnthropicError('Streaming is required for operations that may take longer than 10 minutes. See https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/typescript#long-requests for more details')))
      }
      var p = wire(params)
      if (params && params.stream) {
        var ctl = new AbortController()
        if (opts && opts.signal) opts.signal.addEventListener('abort', function () { ctl.abort() })
        return apiPromise(withRetries(c, p, Object.assign({}, opts, { signal: ctl.signal })).then(function (msg) { return makeRawStream(msg, ctl) }))
      }
      return apiPromise(withRetries(c, p, opts).then(withRequestId))
    }
    parse(params, opts) {
      var c = this._client
      return apiPromise(withRetries(c, wire(params), opts).then(function (m) { return attachParsed(withRequestId(m), params) }))
    }
    stream(params, opts) { return new MessageStream(this._client, wire(params), opts) }
    countTokens(params) {
      var self = this
      return apiPromise(Promise.resolve().then(function () {
        var p = Object.assign({ max_tokens: 1 }, wire(params)); delete p.stream
        validate(p)
        return { input_tokens: countInput(p) }
      }))
    }
  }
  class Anthropic {
    constructor(o) {
      o = o || {}
      var env = (window.process && window.process.env) || {}
      this.apiKey = o.apiKey !== undefined ? o.apiKey : env.ANTHROPIC_API_KEY !== undefined ? env.ANTHROPIC_API_KEY : 'sk-ant-sandbox'
      this.baseURL = o.baseURL || 'https://api.anthropic.com'
      this.maxRetries = o.maxRetries != null ? o.maxRetries : 2
      this.timeout = o.timeout != null ? o.timeout : 600000
      this.messages = new Messages(this)
      this.beta = { messages: this.messages }
    }
  }
  var ERRS = { AnthropicError: AnthropicError, APIError: APIError, APIUserAbortError: APIUserAbortError, APIConnectionError: APIConnectionError,
    APIConnectionTimeoutError: APIConnectionTimeoutError, BadRequestError: BadRequestError, AuthenticationError: AuthenticationError,
    PaymentRequiredError: PaymentRequiredError, PermissionDeniedError: PermissionDeniedError, NotFoundError: NotFoundError,
    RequestTimeoutError: RequestTimeoutError, ConflictError: ConflictError, ContentTooLargeError: ContentTooLargeError,
    UnprocessableEntityError: UnprocessableEntityError, RateLimitError: RateLimitError, InternalServerError: InternalServerError,
    NotImplementedError: NotImplementedError, ServiceUnavailableError: ServiceUnavailableError, GatewayTimeoutError: GatewayTimeoutError,
    OverloadedError: OverloadedError }
  Object.keys(ERRS).forEach(function (k) { Anthropic[k] = ERRS[k] })
  Anthropic.Anthropic = Anthropic
  Anthropic.default = Anthropic

  var mod = Object.assign({ default: Anthropic, Anthropic: Anthropic, MessageStream: MessageStream }, ERRS)
  var zodMod = { zodOutputFormat: zodOutputFormat, default: { zodOutputFormat: zodOutputFormat } }
  window.__mods = Object.assign(window.__mods || {}, { '@anthropic-ai/sdk': mod, '@anthropic-ai/sdk/helpers/zod': zodMod })

  /* ---------- global boshqaruv ---------- */
  var llm = {
    reset: function () { S = fresh(); return llm },
    respond: function (fn) { S.handler = typeof fn === 'function' ? fn : function () { return fn }; return llm },
    queue: function () { for (var i = 0; i < arguments.length; i++) S.queue.push(arguments[i]); return llm },
    fail: function (status, o) { o = o || {}; S.fails.push(Object.assign({ status: status, times: 1 }, o)); return llm },
    clearCache: function () { S.cache.clear(); return llm },
    tok: tok,
    countInput: function (p) { return countInput(p) },
    prices: MODELS,
    get requests() { return S.requests },
    get calls() { return S.calls },
    get last() { return S.requests[S.requests.length - 1] },
    get sleeps() { return S.sleeps },
    get pending() { return S.queue.length },
  }
  window.llm = llm
})()
