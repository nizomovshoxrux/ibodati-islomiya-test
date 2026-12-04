/* Host tomoni: PostgreSQL worker’i bilan ishlash, vaqt chegarasi, zaxira (worker ishlamasa — sahifada). */
import { reactive } from 'vue'

export const pgState = reactive({ state: 'idle', version: '', ms: 0 }) // idle | loading | ready | error

let worker = null
let inline = null // { handle } — worker ishlamagan muhitda
let ready = null
let seq = 0
const pending = new Map()

function startWorker() {
  worker = new Worker(new URL('./pg.worker.js', import.meta.url), { type: 'module', name: 'postgres' })
  worker.onmessage = e => {
    const p = pending.get(e.data.id)
    if (!p) return
    pending.delete(e.data.id)
    clearTimeout(p.t)
    e.data.ok ? p.res(e.data.data) : p.rej(new Error(e.data.error))
  }
  worker.onerror = e => { e.preventDefault && e.preventDefault(); kill(new Error('PostgreSQL ishga tushmadi: ' + (e.message || 'worker xatosi'))) }
}

function kill(err) {
  if (worker) worker.terminate()
  worker = null
  ready = null
  for (const p of pending.values()) { clearTimeout(p.t); p.rej(err) }
  pending.clear()
}

function send(op, payload, ms) {
  if (inline) {
    return Promise.race([
      inline.handle({ op, ...payload }),
      new Promise((_, rej) => setTimeout(() => rej(timeoutErr(ms)), ms)),
    ])
  }
  return new Promise((res, rej) => {
    const id = ++seq
    const t = setTimeout(() => { const e = timeoutErr(ms); kill(e) }, ms)
    pending.set(id, { res, rej, t })
    worker.postMessage({ id, op, ...payload })
  })
}

function timeoutErr(ms) {
  const e = new Error(`So‘rov ${Math.round(ms / 1000)} soniyada tugamadi — to‘xtatildi (cheksiz rekursiya yoki juda katta natija?)`)
  e.timeout = true
  return e
}

/** PostgreSQL’ni yuklaydi (bir marta). Mashq ochilganda oldindan chaqiriladi. */
export function pgWarm() {
  if (ready) return ready
  const t0 = performance.now()
  pgState.state = 'loading'
  const boot = async () => {
    try {
      if (!inline) startWorker()
      return await send('init', {}, 90_000)
    } catch (e) {
      if (inline || e.timeout) throw e
      // worker taqiqlangan muhit (CSP) — sahifaning o‘zida ishlatamiz
      kill(e)
      inline = await import('./pg.core.js')
      return await send('init', {}, 90_000)
    }
  }
  ready = boot().then(r => {
    pgState.state = 'ready'
    pgState.version = r.version
    pgState.ms = Math.round(performance.now() - t0)
    return r
  }, e => {
    pgState.state = 'error'
    ready = null
    throw e
  })
  return ready
}

export async function pgCall(op, payload = {}, ms = 10_000) {
  await pgWarm()
  return send(op, payload, ms)
}

/* ---------- xatolarni tushuntirish (SQLSTATE → o‘zbekcha izoh) ---------- */
const HINTS = {
  '42601': 'Sintaksis xatosi — vergul, qavs yoki kalit so‘z joyini tekshiring.',
  '42703': 'Bunday ustun yo‘q — nomini va jadval taxallusini tekshiring.',
  '42P01': 'Bunday jadval yo‘q — nomi yoki yaratilish tartibini tekshiring.',
  '42883': 'Bunday funksiya yoki operator yo‘q — argument turlarini tekshiring (kerak bo‘lsa ::tur).',
  '42803': 'GROUP BY xatosi — SELECT’dagi har ustun yo GROUP BY’da, yo agregat ichida bo‘lishi kerak.',
  '42702': 'Ustun nomi noaniq — bir nechta jadvalda bor, taxallus bilan yozing (t.id).',
  '42P07': 'Bu nomdagi obyekt allaqachon bor.',
  '42804': 'Tur mos emas — qiymat turini o‘zgartiring (CAST yoki ::tur).',
  '23505': 'UNIQUE cheklovi buzildi — bunday qiymat allaqachon bor.',
  '23503': 'FOREIGN KEY cheklovi buzildi — bog‘langan qator yo‘q yoki unga hali havola bor.',
  '23502': 'NOT NULL cheklovi buzildi — majburiy ustunga qiymat berilmagan.',
  '23514': 'CHECK cheklovi buzildi — qiymat qoidaga mos emas.',
  '23P01': 'EXCLUDE cheklovi buzildi — oraliqlar kesishmoqda.',
  '22P02': 'Qiymat formati noto‘g‘ri (masalan, son o‘rniga matn).',
  '22012': 'Nolga bo‘lish.',
  '22001': 'Matn ustun chegarasidan uzun.',
  '22003': 'Son tur chegarasidan chiqdi.',
  '21000': 'Ichki so‘rov bittadan ko‘p qator qaytardi.',
  '25P02': 'Tranzaksiya avvalgi xato tufayli bekor holatda — ROLLBACK qiling.',
  '40P01': 'Deadlock aniqlandi.',
  '40001': 'Serializatsiya xatosi — tranzaksiyani qayta urinish kerak.',
  '42501': 'Ruxsat yo‘q (GRANT yoki RLS siyosatini tekshiring).',
  '0A000': 'Bu imkoniyat qo‘llab-quvvatlanmaydi.',
  '57014': 'So‘rov bekor qilindi (vaqt chegarasi).',
}
export function explainPgError(err) {
  if (!err) return ''
  let s = err.message
  if (err.line) s += ` (${err.line}-qator)`
  if (err.detail) s += ` — ${err.detail}`
  const h = HINTS[err.code]
  return { text: s, hint: h ? `${h} [${err.code}]` : err.code ? `SQLSTATE ${err.code}` : '' }
}

/* ---------- natijani konsol jadvaliga aylantirish ---------- */
const DATE = 1082, TS = 1114, TSTZ = 1184
const pad = n => String(n).padStart(2, '0')
export function cellText(v, type) {
  if (v === null || v === undefined) return null
  if (v instanceof Date) {
    if (isNaN(v)) return 'Invalid Date'
    if (type === DATE) return `${v.getUTCFullYear()}-${pad(v.getUTCMonth() + 1)}-${pad(v.getUTCDate())}`
    const ms = d => (d.getMilliseconds() ? '.' + String(d.getMilliseconds()).padStart(3, '0') : '')
    if (type === TS) {
      // timestamp (zonasiz) — PGlite uni brauzerning mahalliy vaqti sifatida o‘qiydi
      return `${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(v.getDate())} ${pad(v.getHours())}:${pad(v.getMinutes())}:${pad(v.getSeconds())}${ms(v)}`
    }
    // timestamptz — sessiya zonasi Asia/Tashkent (+05) bo‘yicha
    const z = new Date(v.getTime() + 5 * 3600e3)
    return `${z.getUTCFullYear()}-${pad(z.getUTCMonth() + 1)}-${pad(z.getUTCDate())} ${pad(z.getUTCHours())}:${pad(z.getUTCMinutes())}:${pad(z.getUTCSeconds())}${z.getUTCMilliseconds() ? '.' + String(z.getUTCMilliseconds()).padStart(3, '0') : ''}+05`
  }
  if (v instanceof Uint8Array) return '\\x' + Array.from(v, b => b.toString(16).padStart(2, '0')).join('')
  if (Array.isArray(v)) return '{' + v.map(x => (x === null ? 'NULL' : typeof x === 'object' ? JSON.stringify(x) : String(x))).join(',') + '}'
  if (typeof v === 'object') return JSON.stringify(v)
  if (typeof v === 'boolean') return v ? 't' : 'f'
  return String(v)
}
void TSTZ

export const MAX_ROWS = 50
export function toTable(r) {
  const cols = r.fields.map(f => f.name)
  const src = r.cells || r.rows.map(row => r.fields.map(f => row[f.name]))
  const rows = src.slice(0, MAX_ROWS).map(a => a.map((v, i) => cellText(v, r.fields[i].type)))
  return { type: 'table', cols, rows, more: Math.max(0, src.length - MAX_ROWS), count: src.length, title: r.command, line: r.line }
}
