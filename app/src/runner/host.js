/* Runner host: builds a sandboxed iframe, sends code, collects messages. */
import runtimeSrc from './runtime.js?raw'
import { pgCall, pgState, toTable, explainPgError } from './pg.js'

let seq = 0
let strategy = 'sandbox' // 'sandbox' | 'same' | 'broken'

/* ---------- source transforms ---------- */

// import { a as b, c } from 'vue'  ->  const { a: b, c } = Vue
// bajarilmaydigan, tahlil qilinadigan fayllar (Dockerfile, nginx.conf, YAML) — conf-tools.js
export const CONF_LANGS = ['dockerfile', 'nginx', 'yaml', 'md', 'json']
export const NODE_MODS = ['express', 'supertest', 'zod', 'node:events', 'events', 'node:timers/promises', 'timers/promises', 'node:process', 'process', 'node:crypto', 'crypto', 'node:path', 'path', 'node:buffer', 'buffer', 'redis', 'bullmq', '@anthropic-ai/sdk', '@anthropic-ai/sdk/helpers/zod', 'voyageai', '@modelcontextprotocol/server', '@modelcontextprotocol/client']
export function rewriteModules(code, { files = [], used } = {}) {
  const errors = []
  code = code.replace(/^[ \t]*import\s+([\s\S]*?)\s+from\s+['"]([^'"]+)['"];?[ \t]*$/gm, (all, what, from) => {
    const lines = all.split('\n').length - 1
    const pad = '\n'.repeat(lines)
    if (/^type\s/.test(what)) return pad
    let target
    if (from === 'vue') target = 'Vue'
    else if (NODE_MODS.includes(from)) { target = `__mod(${JSON.stringify(from)})`; used && used.add(from) }
    else {
      const m = from.match(/\/?([A-Za-z0-9_]+)\.vue$/)
      if (m && files.includes(m[1])) target = `__files.${m[1]}`
      else { errors.push(from); return pad }
    }
    what = what.trim()
    if (what.startsWith('{')) return `const ${what.replace(/\btype\s+\w+\s*,?/g, '').replace(/\s+as\s+/g, ': ')} = ${target};${pad}`
    const ns = what.match(/^\*\s+as\s+(\w+)$/)
    if (ns) return `const ${ns[1]} = ${target};${pad}`
    const def = what.match(/^(\w+)(?:\s*,\s*(\{[\s\S]*\}))?$/)
    if (def) return `const ${def[1]} = ${target === 'Vue' || target.startsWith('__files') ? target : target + '.default'}${def[2] ? `, ${def[2].replace(/\s+as\s+/g, ': ')} = ${target}` : ''};${pad}`
    return pad
  })
  code = code.replace(/^[ \t]*import\s+['"][^'"]+['"];?[ \t]*$/gm, '')
  code = code.replace(/^([ \t]*)export\s+default\s+/gm, '$1const __default = ')
  code = code.replace(/^([ \t]*)export\s+(?=(?:async\s+)?function|const\s|let\s|var\s|class\s|type\s|interface\s|enum\s)/gm, '$1')
  code = code.replace(/^[ \t]*export\s*\{[^}]*\}\s*(from\s+['"][^'"]+['"])?;?[ \t]*$/gm, '')
  return { code, errors }
}

// insert __g() at the start of loop bodies (outside strings, comments, regex)
export function guardLoops(src) {
  let out = '', i = 0
  const n = src.length
  let prevSig = '' // last significant char/token for regex detection
  const isIdent = c => /[A-Za-z0-9_$]/.test(c)
  while (i < n) {
    const c = src[i], c2 = src[i + 1]
    if (c === '/' && c2 === '/') { const e = src.indexOf('\n', i); const j = e < 0 ? n : e; out += src.slice(i, j); i = j; continue }
    if (c === '/' && c2 === '*') { const e = src.indexOf('*/', i + 2); const j = e < 0 ? n : e + 2; out += src.slice(i, j); i = j; continue }
    if (c === '"' || c === "'" || c === '`') {
      let j = i + 1, depth = 0
      while (j < n) {
        if (src[j] === '\\') { j += 2; continue }
        if (c === '`' && src[j] === '$' && src[j + 1] === '{') { depth++; j += 2; continue }
        if (c === '`' && depth && src[j] === '}') { depth--; j++; continue }
        if (src[j] === c && !depth) break
        if (src[j] === '\n' && c !== '`') break
        j++
      }
      out += src.slice(i, j + 1); i = j + 1; prevSig = 'x'; continue
    }
    if (c === '/' && (prevSig === '' || /[(,=:[!&|?{};+\-*%<>~^]/.test(prevSig) || prevSig === 'kw')) {
      let j = i + 1, cls = false
      while (j < n && src[j] !== '\n') {
        if (src[j] === '\\') { j += 2; continue }
        if (src[j] === '[') cls = true
        else if (src[j] === ']') cls = false
        else if (src[j] === '/' && !cls) break
        j++
      }
      j++
      while (j < n && /[a-z]/.test(src[j])) j++
      out += src.slice(i, j); i = j; prevSig = 'x'; continue
    }
    if (isIdent(c) && !isIdent(src[i - 1] || '')) {
      let j = i; while (j < n && isIdent(src[j])) j++
      const word = src.slice(i, j)
      out += word; i = j
      if (word === 'for' || word === 'while') {
        // copy balanced (...) then check for {
        let k = i; while (k < n && /\s/.test(src[k])) k++
        if (src[k] === '(') {
          let depth = 0, m = k
          for (; m < n; m++) {
            const ch = src[m]
            if (ch === '"' || ch === "'" || ch === '`') { const q = ch; m++; while (m < n && src[m] !== q) { if (src[m] === '\\') m++; m++ } continue }
            if (ch === '(') depth++
            else if (ch === ')') { depth--; if (depth === 0) break }
          }
          let b = m + 1; while (b < n && /\s/.test(src[b])) b++
          if (src[b] === '{') {
            out += guardLoops(src.slice(i, b + 1)) + '__g();'
            i = b + 1; prevSig = '{'; continue
          }
        }
      } else if (word === 'do') {
        let k = i; while (k < n && /\s/.test(src[k])) k++
        if (src[k] === '{') { out += src.slice(i, k + 1) + '__g();'; i = k + 1; prevSig = '{'; continue }
      }
      prevSig = /^(return|typeof|case|do|else|in|of|new|delete|void|throw|yield|await)$/.test(word) ? 'kw' : 'x'
      continue
    }
    out += c
    if (!/\s/.test(c)) prevSig = c
    i++
  }
  return out
}

let sucrase = null
async function stripTs(code) {
  sucrase ||= await import('sucrase')
  const wrapped = 'async function __u(){\n' + code + '\n}'
  const res = sucrase.transform(wrapped, { transforms: ['typescript'], disableESTransforms: true }).code
  const start = res.indexOf('{\n')
  const end = res.lastIndexOf('\n}')
  if (start < 0 || end < 0) throw new Error('TS o‘girishda xato')
  return res.slice(start + 2, end)
}

function errLine(e) {
  const m = /\((\d+):(\d+)\)/.exec(e.message || '') || (e.loc ? [0, e.loc.line, e.loc.column] : null)
  return m ? Number(m[1]) : null
}

/* ---------- Vue SFC compile ---------- */
let sfc = null
function hash(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(16).padStart(8, '0') }

export function splitFiles(src) {
  const re = /^[ \t]*<!--\s*(?:fayl|file)\s*:\s*([A-Za-z0-9_]+)\.vue\s*-->[ \t]*$/gm
  const parts = []
  let m, last = null, idx = 0
  while ((m = re.exec(src))) {
    if (last) parts.push({ name: last.name, code: src.slice(last.end, m.index), line: last.line })
    else if (src.slice(0, m.index).trim()) parts.push({ name: 'App', code: src.slice(0, m.index), line: 1 })
    last = { name: m[1], end: m.index + m[0].length, line: src.slice(0, m.index + m[0].length).split('\n').length }
    idx++
  }
  if (last) parts.push({ name: last.name, code: src.slice(last.end), line: last.line })
  if (!parts.length) parts.push({ name: 'App', code: src, line: 1 })
  return parts
}

async function compileVue(src) {
  sfc ||= await import('@lib/compiler-sfc')
  const files = splitFiles(src)
  const names = files.map(f => f.name)
  const out = []
  let css = ''
  for (const f of files) {
    const filename = f.name + '.vue'
    const { descriptor, errors } = sfc.parse(f.code, { filename })
    if (errors.length) throw fileErr(errors[0], f)
    const id = 'data-v-' + hash(f.name)
    const lang = (descriptor.scriptSetup || descriptor.script || {}).lang
    let js
    try {
      if (descriptor.script || descriptor.scriptSetup) {
        const r = sfc.compileScript(descriptor, { id, inlineTemplate: !!descriptor.scriptSetup, genDefaultAs: '__sfc__', isProd: true })
        js = r.content
        if (!descriptor.scriptSetup && descriptor.template) {
          const t = sfc.compileTemplate({ source: descriptor.template.content, filename, id, compilerOptions: { bindingMetadata: r.bindings } })
          if (t.errors.length) throw t.errors[0]
          js += '\n' + t.code.replace(/export function render/, 'function render') + '\n__sfc__.render = render'
        }
      } else {
        const t = sfc.compileTemplate({ source: descriptor.template ? descriptor.template.content : '', filename, id })
        if (t.errors.length) throw t.errors[0]
        js = 'const __sfc__ = {}\n' + t.code.replace(/export function render/, 'function render') + '\n__sfc__.render = render'
      }
    } catch (e) { throw fileErr(e, f) }
    if (lang === 'ts') js = await stripTs(js)
    const rw = rewriteModules(js, { files: names })
    if (rw.errors.length) throw new Error(`${filename}: faqat 'vue' va mashqdagi .vue fayllar import qilinadi (${rw.errors.join(', ')})`)
    out.push({ name: f.name, js: guardLoops(rw.code) })
    for (const s of descriptor.styles) css += s.content + '\n'
  }
  return { files: out, css }
}
function fileErr(e, f) {
  const msg = typeof e === 'string' ? e : e.message || String(e)
  const line = e.loc && e.loc.start ? e.loc.start.line : null
  const err = new Error(`${f.name}.vue${line ? `, ${line}-qator` : ''}: ${msg.split('\n')[0]}`)
  err.line = line ? line + f.line - 1 : null
  return err
}

/* ---------- libraries for the sandbox ---------- */
const libLoaders = {
  vue: () => import('@lib/vue-runtime?raw'),
  marked: () => import('@lib/marked?raw'),
  dompurify: () => import('@lib/dompurify?raw'),
  tailwind: () => import('@lib/tailwind?raw'),
  backend: () => import('./backend.js?raw'),
  zod: () => import('./vendor/zod.iife.js?raw'),
  redis: () => import('./redis-mock.js?raw'),
  bullmq: () => import('./bullmq-mock.js?raw'),
  conf: () => import('./conf-tools.js?raw'),
  yaml: () => import('./vendor/yaml.iife.js?raw'),
  mcp: () => import('./vendor/mcp.iife.js?raw'),
  anthropic: () => import('./anthropic-mock.js?raw'),
  voyage: () => import('./voyage-mock.js?raw'),
}
const libCache = {}
async function lib(name) {
  libCache[name] ||= libLoaders[name]().then(m => m.default)
  return libCache[name]
}

/* ---------- page ---------- */
function pageHtml(rid, dark) {
  const fg = dark ? '#e8eef7' : '#0f1b2d', bg = dark ? '#0c1424' : '#ffffff', ln = dark ? '#26364f' : '#d8e0ea'
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>:root{color-scheme:${dark ? 'dark' : 'light'}}@layer sb{body{margin:0;padding:16px;background:${bg};color:${fg};font:15px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
button,input,select,textarea{font:inherit;color:inherit}button{cursor:pointer;padding:6px 12px;border-radius:8px;border:1px solid ${ln};background:${dark ? '#18253d' : '#f4f6f9'}}button:disabled{opacity:.55;cursor:default}
input,select,textarea{border:1px solid ${ln};border-radius:8px;padding:6px 9px;background:transparent}ul{padding-left:20px}}
#__tests{position:absolute;left:-10000px;top:0;width:800px}</style>
</head><body><div id="app"></div><div id="__tests" aria-hidden="true"></div>
<script>window.__RID__=${rid};</script>
<script>${runtimeSrc}</script>
<script>(function(){var go=function(e){if(e.source!==parent||!e.data||e.data.type!=='exec'||e.data.rid!==${rid})return;removeEventListener('message',go);window.__data=e.data.data||null;e.data.scripts.forEach(function(src){var s=document.createElement('script');s.textContent=src;document.body.appendChild(s)})};addEventListener('message',go)})()</script>
</body></html>`
}

/* ---------- run ---------- */
/**
 * opts: { lang: 'js'|'ts'|'vue', code, prelude, tests, libs[], container, visible, dark, onEvent }
 * returns { done: Promise<result>, dispose() }
 */
export function run(opts) {
  const rid = ++seq
  const events = []
  let iframe = null, timer = null, finished = false
  let resolveDone
  const done = new Promise(r => (resolveDone = r))
  const emit = ev => { events.push(ev); opts.onEvent && opts.onEvent(ev) }
  const finish = res => {
    if (finished) return
    finished = true
    clearTimeout(timer)
    window.removeEventListener('message', onMsg)
    resolveDone({ ...res, events })
  }
  let userOffset = 0, userLines = 0, tries = 0

  const onMsg = e => {
    if (!iframe || e.source !== iframe.contentWindow) return
    const d = e.data
    if (!d || d.rid !== rid) return
    if (d.type === 'ready') { ready(); return }
    if (d.type === 'db') { dbBridge(d); return }
    if (d.type === 'error' && d.line && userOffset) {
      const l = d.line - userOffset
      if (l > 0 && l <= userLines) d.message += ` (${l}-qator)`
    }
    if (d.type === 'done') { finish({ status: d.status, summary: d.summary }); return }
    emit(d)
  }

  let scripts = null
  const data = {}
  const useDb = opts.lang === 'sql' || !!opts.db
  let readyTimer = null
  // sandbox’dagi db.query()/db.exec() → PostgreSQL worker → javob iframe’ga
  const dbBridge = d => {
    const reply = r => { if (iframe && iframe.contentWindow && !finished) iframe.contentWindow.postMessage({ type: 'dbres', rid, id: d.id, ok: r.ok, result: r.result, error: r.error }, '*') }
    if (!useDb) { reply({ ok: false, error: { message: 'Bu mashqda baza yo‘q' } }); return }
    pgCall(d.op === 'exec' ? 'exec' : 'query', { sql: d.sql, params: d.params }, 8000)
      .then(reply, e => reply({ ok: false, error: { message: e.message } }))
  }
  const ready = () => {
    clearTimeout(readyTimer)
    if (strategy === 'broken') strategy = 'sandbox'
    iframe.contentWindow.postMessage({ type: 'exec', rid, scripts, data }, '*')
    timer = setTimeout(() => {
      emit({ type: 'error', message: 'Kod 15 soniyada tugamadi — to‘xtatildi.' })
      finish({ status: 'timeout' })
    }, 15000)
  }

  const mount = () => {
    if (iframe) iframe.remove()
    iframe = document.createElement('iframe')
    iframe.title = 'Kod natijasi'
    if (strategy === 'sandbox') iframe.setAttribute('sandbox', 'allow-scripts')
    iframe.className = 'run-frame' + (opts.visible ? ' is-visible' : '')
    iframe.srcdoc = pageHtml(rid, !!opts.dark)
    ;(opts.container || document.body).appendChild(iframe)
    readyTimer = setTimeout(() => {
      tries++
      // mustaqil versiyada same-origin zaxirasi yo‘q: foydalanuvchi kodi sahifa (token) bilan bir origin’da ishlamasin
      if (strategy === 'sandbox' && tries < 2 && !import.meta.env.VITE_BACKEND) { strategy = 'same'; mount(); return }
      strategy = 'broken'
      emit({ type: 'error', message: 'Bu brauzerda ichki konsol ishga tushmadi (xavfsizlik siyosati skriptlarni bloklagan bo‘lishi mumkin).' })
      finish({ status: 'error' })
    }, 3500)
  }

  ;(async () => {
    try {
      scripts = await build(opts)
    } catch (e) {
      emit({ type: 'error', message: e.message || String(e), compile: true })
      finish({ status: 'compile' })
      return
    }
    window.addEventListener('message', onMsg)
    mount()
  })()

  async function prepareDb(o) {
    if (pgState.state !== 'ready') emit({ type: 'note', text: 'PostgreSQL 19 ishga tushirilmoqda… (birinchi marta ~5 MB yuklanadi)' })
    let res
    try {
      res = await pgCall('run', { schema: o.schema || '', sql: o.lang === 'sql' ? o.code || '' : '' }, 8000)
    } catch (e) {
      throw new Error(e.timeout ? e.message : 'PostgreSQL ishga tushmadi: ' + e.message)
    }
    if (res.schemaError) throw new Error('Mashqning tayyor sxemasida xato: ' + res.schemaError.message)
    if (o.lang === 'sql') {
      for (const r of res.results) {
        if (r.error) { const x = explainPgError(r.error); emit({ type: 'error', message: x.text, hint: x.hint, sql: true }) }
        else if (r.fields.length) emit(toTable(r))
        else emit({ type: 'note', text: `${r.command || 'OK'}${r.rowCount ? ' — ' + r.rowCount + ' qator' : ''}`, line: r.line })
      }
      if (!res.results.length) emit({ type: 'note', text: 'SQL bo‘sh — bajariladigan buyruq yo‘q.' })
      if (res.rolledBack) emit({ type: 'log', level: 'warn', parts: [{ k: 'str', s: 'Tugallanmagan tranzaksiya qoldi — ROLLBACK qilindi (COMMIT unutildimi?)' }] })
    }
    data.results = res.results.filter(r => !r.error).map(r => ({ sql: r.sql, line: r.line, command: r.command, fields: r.fields.map(f => f.name), rows: r.rows, rowCount: r.rowCount }))
    data.sqlError = (res.results.find(r => r.error) || {}).error || null
  }

  async function build(o) {
    if (useDb) await prepareDb(o)
    const libs = new Set(o.libs || [])
    if (o.lang === 'vue') libs.add('vue')
    const list = []
    const used = new Set()
    const probe = (o.code || '') + '\n' + (o.prelude || '') + '\n' + (o.tests || '')
    rewriteModules(probe, { used })
    if (/from\s+['"](express|supertest|node:|events|process|crypto|timers|path)/.test(probe) || /\b(express\(|request\(app|process\.(env|nextTick|on|exit)|EventEmitter|setImmediate|Buffer\.)/.test(probe)) libs.add('backend')
    if (used.has('zod') || /\bz\.(object|string|number|enum|array|coerce|boolean|infer)\b/.test(probe)) libs.add('zod')
    if (used.has('redis') || /\bcreateClient\(/.test(probe)) libs.add('redis')
    if (used.has('bullmq')) libs.add('bullmq')
    if (used.has('@anthropic-ai/sdk') || used.has('@anthropic-ai/sdk/helpers/zod') || /\bllm\.(respond|queue|fail|reset|requests|calls|last|tok)\b/.test(probe)) libs.add('anthropic')
    if (used.has('@anthropic-ai/sdk/helpers/zod')) libs.add('zod')
    if (used.has('voyageai') || /\btoyEmbed\(/.test(probe)) libs.add('voyage')
    if (used.has('@modelcontextprotocol/server') || used.has('@modelcontextprotocol/client')) { libs.add('zod'); libs.add('mcp') }
    if (CONF_LANGS.includes(o.lang)) { libs.add('conf'); if (o.lang === 'yaml' || o.lang === 'md') libs.add('yaml') }
    for (const name of ['vue', 'marked', 'dompurify', 'tailwind', 'backend', 'zod', 'redis', 'bullmq', 'yaml', 'conf', 'mcp', 'anthropic', 'voyage']) {
      if (!libs.has(name)) continue
      if (name === 'tailwind') list.push('window.__cw = console.warn; console.warn = function () {}')
      list.push(await lib(name))
      if (name === 'tailwind') list.push('console.warn = window.__cw')
      if (name === 'zod') list.push("window.__mods = Object.assign(window.__mods || {}, { zod: Object.assign({ default: window.z, z: window.z }, window.z) })")
      if (name === 'mcp') list.push("window.__mods = Object.assign(window.__mods || {}, { '@modelcontextprotocol/server': { McpServer: __mcp.McpServer, ResourceTemplate: __mcp.ResourceTemplate, InMemoryTransport: __mcp.InMemoryTransport }, '@modelcontextprotocol/client': { Client: __mcp.Client, InMemoryTransport: __mcp.InMemoryTransport } })")
    }
    if (libs.has('tailwind')) list.unshift(`(function(){var s=document.createElement('style');s.type='text/tailwindcss';s.textContent='@theme{--color-brand-50:#eef4ff;--color-brand-100:#dbe7fe;--color-brand-600:#1d4ed8;--color-brand-700:#1e40af}';document.head.appendChild(s)})()`)

    const vueHead = libs.has('vue')
      ? 'const { ref, reactive, computed, watch, watchEffect, nextTick, effectScope, onScopeDispose, toRefs, toRef, toRaw, shallowRef, onWatcherCleanup, h, defineComponent } = Vue;\n'
      : ''
    let user = o.code || ''
    let filesJs = ''
    if (CONF_LANGS.includes(o.lang)) {
      data.source = o.code || ''
      user = `window.__confRun(${JSON.stringify(o.lang)})`
    } else if (o.lang === 'sql') {
      user = ''
      list.push(`window.results = (window.__data && window.__data.results) || [];
window.sqlError = window.__data && window.__data.sqlError;
window.result = window.results.filter(function (r) { return r.fields.length }).pop() || new Proxy({}, { get: function (_, k) {
  if (['rows', 'fields', 'rowCount', 'command'].indexOf(k) === -1) return undefined
  throw new Error(window.sqlError ? 'SQL xato bilan tugadi — avval konsoldagi xatoni tuzating' : 'So‘rov jadval qaytarmadi (SELECT yoki … RETURNING kerak)')
} });`)
    } else if (o.lang === 'vue') {
      const { files, css } = await compileVue(user)
      if (css.trim()) list.push(`(function(){var s=document.createElement('style');s.textContent=${JSON.stringify(css)};document.head.appendChild(s)})()`)
      filesJs = 'const __files = window.__files = {};\n' + files.map(f => `__files.${f.name} = (function(){\n${f.js}\nreturn __sfc__ })();\n__files.${f.name}.name = __files.${f.name}.name || ${JSON.stringify(f.name)};\n`).join('')
        + files.map(f => `const ${f.name} = __files.${f.name};\n`).join('')
      user = ''
    } else {
      const rw = rewriteModules(user)
      if (rw.errors.length) throw new Error(`Sandbox’da faqat 'vue' moduli bor: ${rw.errors.join(', ')} import qilib bo‘lmaydi`)
      user = rw.code
      if (o.lang === 'ts') {
        try { user = await stripTs(user) } catch (e) {
          const l = errLine(e)
          throw new Error('TypeScript sintaksis xatosi' + (l ? ` (${Math.max(1, l - 1)}-qator)` : '') + ': ' + (e.message || '').replace(/\s*\(\d+:\d+\)\s*$/, ''))
        }
      }
      user = guardLoops(user)
    }
    if (o.globals) list.push(o.globals)
    const testsJs = o.tests ? `;(() => {\n${vueHead}${rewriteModules(o.tests).code}\n})();\n` : ''
    const preludeJs = o.prelude ? rewriteModules(o.prelude).code + '\n' : ''
    const head = `window.__main = async function () {\n'use strict';\n${preludeJs}${testsJs}${filesJs}`
    userOffset = head.split('\n').length - 1
    userLines = user.split('\n').length
    const tail = o.lang === 'vue' && o.preview !== false
      ? `\n;{ const __app = Vue.createApp(App); for (const k in __files) __app.component(k, __files[k]); __app.config.warnHandler = m => console.warn('[Vue] ' + m); __app.config.errorHandler = e => console.error(e); __app.mount('#app') }`
      : ''
    list.push(head + user + tail + '\n}\n//# sourceURL=kod.js')
    const hasTests = !!o.tests || !!o.collectTests
    list.push(`(async function () {
  var post = window.__post
  if (typeof window.__main !== 'function') { post({ type: 'done', status: 'syntax' }); return }
  var status = 'ok'
  try {
    var r = await Promise.race([window.__main(), new Promise(function (res) { window.__realST(function () { res('__t') }, ${o.mainTimeout || 6000}) })])
    if (r === '__t') { status = 'timeout'; post({ type: 'error', message: 'Kod ${(o.mainTimeout || 6000) / 1000} soniyada tugamadi (tugamaydigan await?)' }) }
  } catch (e) {
    status = 'error'
    var m = /kod\\.js:(\\d+)/.exec((e && e.stack) || '')
    post({ type: 'error', message: (e && e.name ? e.name + ': ' : '') + ((e && e.message) || String(e)), line: m ? Number(m[1]) : 0 })
  }
  var summary = null
  if (${hasTests}) summary = await window.__runTests()
  await new Promise(function (res) { window.__realST(res, 30) })
  post({ type: 'done', status: status, summary: summary })
})()`)
    return list
  }

  return {
    done,
    get iframe() { return iframe },
    dispose() { finish({ status: 'disposed' }); if (iframe && !opts.keep) iframe.remove() },
  }
}

/* convenience: run and gather logs as text lines */
export function logText(ev) {
  return ev.parts.map(p => p.s).join(' ')
}
