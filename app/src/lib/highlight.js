// Tiny highlighter for the editor; emits Pygments-like classes so code.css colours apply.
const KW = new Set(('const let var function return if else for while do break continue new class extends import from export default ' +
  'async await try catch finally throw typeof instanceof in of switch case this void delete yield static get set ' +
  'interface type enum implements as readonly keyof never unknown any declare namespace satisfies infer is').split(' '))
const CONST = new Set('true false null undefined NaN Infinity'.split(' '))
const BUILTIN = new Set(('console Math JSON Promise Object Array String Number Boolean Date Map Set WeakMap Symbol Error TypeError ' +
  'RangeError URL URLSearchParams fetch window document setTimeout clearTimeout setInterval clearInterval structuredClone ' +
  'AbortController Intl localStorage sessionStorage queueMicrotask performance Response Headers Vue expect test it describe vi ' +
  'tasks users sleep ApiError mount').split(' '))
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const span = (c, s) => `<span class="${c}">${esc(s)}</span>`

const JS_RE = /(\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|(`(?:\\[\s\S]|\$\{[^}]*\}|[^\\`])*`?|'(?:\\.|[^\\'\n])*'?|"(?:\\.|[^\\"\n])*"?)|(\b\d[\d_]*(?:\.\d+)?(?:e[+-]?\d+)?n?\b|\b0x[\da-f]+\b)|([A-Za-z_$][\w$]*)(\s*\()?|([^\sA-Za-z_$\d'"`/]+|\/)/gi

export function hlJs(src) {
  let out = '', last = 0, m
  JS_RE.lastIndex = 0
  while ((m = JS_RE.exec(src))) {
    if (m.index > last) out += esc(src.slice(last, m.index))
    if (m[1]) out += span('c1', m[1])
    else if (m[2]) out += span('s1', m[2])
    else if (m[3]) out += span('m', m[3])
    else if (m[4]) {
      const w = m[4]
      if (KW.has(w)) out += span('k', w)
      else if (CONST.has(w)) out += span('kc', w)
      else if (BUILTIN.has(w)) out += span('nb', w)
      else if (m[5]) out += span('nf', w)
      else out += esc(w)
      if (m[5]) out += esc(m[5])
    } else if (m[6]) out += span('o', m[6])
    last = JS_RE.lastIndex
    if (m[0] === '') JS_RE.lastIndex++
  }
  return out + esc(src.slice(last))
}

function hlAttrs(s) {
  return s.replace(/([\s]+)([:@#]?[\w.:-]+)(\s*=\s*)?("[^"]*"?|'[^']*'?)?/g, (all, sp, name, eq, val) => {
    let r = esc(sp) + span('na', name)
    if (eq) r += esc(eq)
    if (val) {
      if (/^[:@#]|^v-/.test(name) && val.length > 1) r += span('s2', val[0]) + hlJs(val.slice(1, val.endsWith(val[0]) ? -1 : undefined)) + (val.length > 1 && val.endsWith(val[0]) ? span('s2', val[0]) : '')
      else r += span('s2', val)
    }
    return r
  })
}

export function hlVue(src) {
  let out = ''
  let i = 0
  const n = src.length
  while (i < n) {
    if (src.startsWith('<!--', i)) {
      const e = src.indexOf('-->', i + 4)
      const j = e < 0 ? n : e + 3
      out += span('c1', src.slice(i, j)); i = j; continue
    }
    if (src[i] === '<' && /[A-Za-z/]/.test(src[i + 1] || '')) {
      const e = src.indexOf('>', i)
      const j = e < 0 ? n : e + 1
      const tag = src.slice(i, j)
      const mm = tag.match(/^<\/?([\w-]+)/)
      const name = mm ? mm[1] : ''
      out += esc(tag.slice(0, 1 + (tag[1] === '/' ? 1 : 0))) + span('nt', name) + hlAttrs(tag.slice(mm ? mm[0].length : 1, tag.endsWith('>') ? -1 : undefined)) + (tag.endsWith('>') ? esc('>') : '')
      i = j
      if (!tag.startsWith('</') && (name === 'script' || name === 'style')) {
        const close = src.indexOf('</' + name, i)
        const k = close < 0 ? n : close
        const body = src.slice(i, k)
        out += name === 'script' ? hlJs(body) : hlCss(body)
        i = k
      }
      continue
    }
    if (src.startsWith('{{', i)) {
      const e = src.indexOf('}}', i + 2)
      const j = e < 0 ? n : e
      out += span('o', '{{') + hlJs(src.slice(i + 2, j)) + (e < 0 ? '' : span('o', '}}'))
      i = e < 0 ? n : e + 2
      continue
    }
    const next = src.slice(i).search(/<|\{\{/)
    const j = next <= 0 ? (next === 0 ? i + 1 : n) : i + next
    out += esc(src.slice(i, j))
    i = j
  }
  return out
}

function hlCss(s) {
  return esc(s).replace(/(\/\*[\s\S]*?\*\/)|([\w-]+)(\s*:)(?![^{]*\{)|(#[\da-f]{3,8}\b|\b\d+(?:\.\d+)?(?:px|rem|em|%|ms|s)?\b)/gi,
    (all, c, prop, colon, num) => c ? `<span class="c1">${c}</span>` : prop ? `<span class="na">${prop}</span>${colon}` : `<span class="m">${num}</span>`)
}


/* ---------- SQL (PostgreSQL) ---------- */
const SQL_KW = new Set(('select from where and or not in is null as on join inner left right full outer cross lateral using natural group by having order asc desc nulls first last limit offset fetch next rows only ' +
  'insert into values default update set delete returning truncate merge matched then when else end case distinct all any some exists between like ilike similar ' +
  'create table alter drop add column constraint primary key foreign references unique check index concurrently if replace view materialized schema sequence type enum extension function procedure trigger language ' +
  'begin commit rollback savepoint release transaction isolation level read committed repeatable serializable for share skip locked nowait start ' +
  'with recursive union intersect except over partition window range unbounded preceding following current row filter within ' +
  'grant revoke to role policy enable disable row security owner cascade restrict no action generated always identity stored ' +
  'explain analyze verbose costs buffers format vacuum repack cluster do conflict nothing ignore respect cast collate tablespace include ' +
  'true false asc deferrable initially deferred immediate temp temporary unlogged comment is of only').split(' '))
const SQL_TYPES = new Set(('int integer bigint smallint serial bigserial numeric decimal real double precision float text varchar char character varying boolean bool ' +
  'date time timestamp timestamptz interval uuid json jsonb bytea inet cidr citext tsvector tsquery int4 int8 int2 float8 money xml point daterange tstzrange int4range zone without').split(' '))
const SQL_RE = /(--[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|('(?:''|[^'])*'?|\$\$[\s\S]*?(?:\$\$|$))|("(?:""|[^"])*"?)|(\$\d+|\b\d+(?:\.\d+)?\b)|([A-Za-z_][\w$]*)(\s*\()?|(::|[^\sA-Za-z_\d'"$]+)/g
export function hlSql(src) {
  let out = '', last = 0, m
  SQL_RE.lastIndex = 0
  while ((m = SQL_RE.exec(src))) {
    if (m.index > last) out += esc(src.slice(last, m.index))
    if (m[1]) out += span('c1', m[1])
    else if (m[2]) out += span('s1', m[2])
    else if (m[3]) out += span('nv', m[3])
    else if (m[4]) out += span('m', m[4])
    else if (m[5]) {
      const w = m[5], lw = w.toLowerCase()
      if (SQL_KW.has(lw)) out += span('k', w)
      else if (SQL_TYPES.has(lw)) out += span('kt', w)
      else if (m[6]) out += span('nf', w)
      else out += esc(w)
      if (m[6]) out += esc(m[6])
    } else if (m[7]) out += span('o', m[7])
    last = SQL_RE.lastIndex
    if (m[0] === '') SQL_RE.lastIndex++
  }
  return out + esc(src.slice(last))
}

/* ---- konfiguratsiya fayllari: Dockerfile, YAML, nginx ---- */
function tokenize(src, re, fn) {
  let out = '', last = 0, m
  re.lastIndex = 0
  while ((m = re.exec(src))) {
    if (m.index > last) out += esc(src.slice(last, m.index))
    out += fn(m)
    last = re.lastIndex
    if (m[0] === '') re.lastIndex++
  }
  return out + esc(src.slice(last))
}
const DF_RE = /(^[ \t]*#[^\n]*)|(^[ \t]*(?:FROM|RUN|CMD|LABEL|EXPOSE|ENV|ADD|COPY|ENTRYPOINT|VOLUME|USER|WORKDIR|ARG|ONBUILD|STOPSIGNAL|HEALTHCHECK|SHELL|MAINTAINER)\b)|(\s(?:AS|as)\s)|(--[a-z-]+(?==)?)|("(?:\\.|[^"\\\n])*"?|'[^'\n]*'?)|(\$\{[^}\n]*\}?|\$[A-Za-z_]\w*)|(\b\d+(?:\.\d+)*\b)/gm
export function hlDockerfile(src) {
  return tokenize(src, DF_RE, m => m[1] ? span('c1', m[1]) : m[2] ? span('k', m[2]) : m[3] ? span('k', m[3]) : m[4] ? span('nb', m[4])
    : m[5] ? span('s1', m[5]) : m[6] ? span('vi', m[6]) : span('m', m[7]))
}
const YAML_RE = /(#[^\n]*)|(^[ \t]*(?:- +)?)([A-Za-z_$<][\w$.\-/<]*|"[^"\n]*"|'[^'\n]*')(?=[ \t]*:(?:\s|$))|(\$\{\{[^}\n]*\}\}|\$\{[^}\n]*\})|("(?:\\.|[^"\\\n])*"?|'(?:''|[^'\n])*'?)|([&*][\w-]+)|(\b(?:true|false|null|yes|no|on|off)\b|(?<![\w.-])-?\d+(?:\.\d+)?(?![\w.:-]))/gm
export function hlYaml(src) {
  return tokenize(src, YAML_RE, m => m[1] ? span('c1', m[1]) : m[3] ? esc(m[2] || '') + span('nt', m[3]) : m[4] ? span('vi', m[4])
    : m[5] ? span('s1', m[5]) : m[6] ? span('na', m[6]) : span('m', m[7]))
}
const NGX_RE = /(#[^\n]*)|(?<=(?:^|[;{}]|#[^\n]*\n)\s*)([a-z_][a-z0-9_]*)(?=[\s;{])|("(?:\\.|[^"\\])*"?|'[^']*'?)|(\$\{?[A-Za-z_]\w*\}?)|(\b\d+[kmsdhKMG]?\b)|([{};])/g
export function hlNginx(src) {
  return tokenize(src, NGX_RE, m => m[1] ? span('c1', m[1]) : m[2] ? span('k', m[2]) : m[3] ? span('s1', m[3])
    : m[4] ? span('vi', m[4]) : m[5] ? span('m', m[5]) : span('o', m[6]))
}

// Markdown: frontmatter — YAML sifatida; sarlavhalar, kod bloklari, `inline`, **qalin**, havolalar, @import, $ARGUMENTS
const MD_RE = /^(```[^\n]*\n[\s\S]*?(?:\n```[ \t]*(?=\n|$)|$))|(^#{1,6}[ \t][^\n]*)|(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(\[[^\]\n]*\]\([^)\s]*\))|((?<![\w@])@[\w~.\/-]*[\w\/-]|\$(?:ARGUMENTS(?:\[\d+\])?|\d+|\{[A-Z_]+\})|!`[^`\n]*`)|(^[ \t]*(?:[-*+]|\d+\.)(?=[ \t]))|(<!--[\s\S]*?-->)/gm
export function hlMd(src) {
  let fm = ''
  const m = /^---\n[\s\S]*?\n---(?=\n|$)/.exec(src)
  if (m) { fm = span('o', '---') + '\n' + hlYaml(m[0].slice(4, -4)) + '\n' + span('o', '---'); src = src.slice(m[0].length) }
  return fm + tokenize(src, MD_RE, x => x[1] ? span('s1', x[1]) : x[2] ? span('k', x[2]) : x[3] ? span('s2', x[3]) : x[4] ? span('nt', x[4])
    : x[5] ? span('na', x[5]) : x[6] ? span('vi', x[6]) : x[7] ? span('o', x[7]) : span('c1', x[8]))
}

export function highlight(src, lang) {
  return lang === 'vue' ? hlVue(src) : lang === 'sql' ? hlSql(src) : lang === 'dockerfile' ? hlDockerfile(src)
    : lang === 'yaml' ? hlYaml(src) : lang === 'nginx' ? hlNginx(src) : lang === 'md' ? hlMd(src) : hlJs(src)
}
