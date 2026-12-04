// SQL matnini alohida buyruqlarga bo‘ladi (psql kabi: har biri alohida bajariladi).
// Satrlar ('..', E'..'), identifikatorlar ("..), izohlar (-- va blokli), $teg$ … $teg$ bloklari hisobga olinadi.
export function splitSql(src) {
  const out = []
  let i = 0, start = 0
  const n = src.length
  const push = end => {
    const raw = src.slice(start, end)
    if (stripComments(raw).trim()) {
      const lead = raw.length - raw.trimStart().length
      // qator raqami — izohlardan keyingi birinchi kod belgisi
      const m = /^(?:\s+|--[^\n]*|\/\*[\s\S]*?\*\/)*/.exec(raw)
      out.push({ sql: raw.trim(), offset: start + lead, line: lineAt(src, start + (m ? m[0].length : lead)) })
    }
  }
  while (i < n) {
    const c = src[i], d = src[i + 1]
    if (c === '-' && d === '-') { const e = src.indexOf('\n', i); i = e < 0 ? n : e + 1; continue }
    if (c === '/' && d === '*') {
      let depth = 1, j = i + 2
      while (j < n && depth) {
        if (src[j] === '/' && src[j + 1] === '*') { depth++; j += 2 } else if (src[j] === '*' && src[j + 1] === '/') { depth--; j += 2 } else j++
      }
      i = j; continue
    }
    if (c === "'") {
      const esc = i > 0 && /[eE]/.test(src[i - 1]) && !/[\w$]/.test(src[i - 2] || '')
      let j = i + 1
      while (j < n) {
        if (esc && src[j] === '\\') { j += 2; continue }
        if (src[j] === "'") { if (src[j + 1] === "'") { j += 2; continue } break }
        j++
      }
      i = j + 1; continue
    }
    if (c === '"') { let j = i + 1; while (j < n) { if (src[j] === '"') { if (src[j + 1] === '"') { j += 2; continue } break } j++ } i = j + 1; continue }
    if (c === '$' && !/[\w$]/.test(src[i - 1] || '')) {
      const m = /^\$([A-Za-z_][\w]*)?\$/.exec(src.slice(i, i + 64))
      if (m) {
        const tag = m[0]
        const e = src.indexOf(tag, i + tag.length)
        i = e < 0 ? n : e + tag.length
        continue
      }
    }
    if (c === ';') { push(i); start = i + 1 }
    i++
  }
  push(n)
  return out
}

export function stripComments(s) {
  return s.replace(/--[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '')
}

export function lineAt(src, offset) {
  let l = 1
  for (let i = 0; i < offset && i < src.length; i++) if (src[i] === '\n') l++
  return l
}

/** Buyruq turi: SELECT, INSERT, CREATE TABLE … (natija sarlavhasi uchun) */
export function commandOf(sql) {
  const w = stripComments(sql).trim().split(/\s+/).slice(0, 3).map(x => x.toUpperCase().replace(/[^A-Z_]/g, ''))
  if (!w[0]) return ''
  if (['CREATE', 'DROP', 'ALTER'].includes(w[0])) {
    if (w[1] === 'UNIQUE' || w[1] === 'OR' || w[1] === 'TEMP' || w[1] === 'TEMPORARY') return w[0] + ' ' + (w[2] || '')
    return w[0] + ' ' + (w[1] || '')
  }
  return w[0]
}
