/* PGlite (PostgreSQL 19, WebAssembly) — worker ichida (yoki zaxira sifatida sahifada) ishlaydi.
   Bitta baza; har mashqdan oldin toza holatga qaytariladi (sxemalar, rollar, sessiya sozlamalari). */
import { PGlite } from '@electric-sql/pglite'
// kichik contrib kengaytmalar (har biri 5–25 KB): CREATE EXTENSION bilan yoqiladi
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist'
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'
import { citext } from '@electric-sql/pglite/contrib/citext'
import { vector } from '@electric-sql/pglite-pgvector'
import wasmUrl from '@lib/pglite-wasm?url'
import initdbUrl from '@lib/pglite-initdb?url'
import dataUrl from '@lib/pglite-data?url'
import { splitSql, commandOf } from './sqlsplit.js'

let db = null
let assets = null

async function wasm(url) {
  const r = await fetch(url)
  if (!r.ok) throw new Error('PostgreSQL fayli yuklanmadi: ' + r.status)
  return WebAssembly.compile(await r.arrayBuffer())
}

async function open() {
  if (db && !db.closed) return db
  assets ||= await Promise.all([
    wasm(wasmUrl),
    wasm(initdbUrl),
    fetch(dataUrl).then(r => { if (!r.ok) throw new Error('PostgreSQL ma’lumot fayli yuklanmadi: ' + r.status); return r.blob() }),
  ])
  db = await PGlite.create({ pgliteWasmModule: assets[0], initdbWasmModule: assets[1], fsBundle: assets[2], extensions: { btree_gist, pg_trgm, citext, vector } })
  return db
}

const RESET_SQL = `
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT nspname FROM pg_namespace
           WHERE nspname NOT IN ('pg_catalog', 'information_schema') AND nspname NOT LIKE 'pg\\_%' LOOP
    EXECUTE format('DROP SCHEMA %I CASCADE', r.nspname);
  END LOOP;
  FOR r IN SELECT rolname FROM pg_roles WHERE oid >= 16384 AND rolname <> current_user LOOP
    EXECUTE format('DROP OWNED BY %I CASCADE', r.rolname);
    EXECUTE format('DROP ROLE %I', r.rolname);
  END LOOP;
END $$;
CREATE SCHEMA public;
GRANT USAGE ON SCHEMA public TO PUBLIC;      -- initdb’dagi standart holat (rollar jadvallarni ko‘rsin)
SET TIME ZONE 'Asia/Tashkent';
`

async function reset() {
  const d = await open()
  try { await d.exec('ROLLBACK') } catch { /* tranzaksiya yo‘q */ }
  try {
    await d.exec('RESET ROLE; RESET SESSION AUTHORIZATION; DISCARD ALL;')
    await d.exec(RESET_SQL)
  } catch (e) {
    // kutilmagan holat — bazani qaytadan yaratamiz
    try { await d.close() } catch { /* */ }
    db = null
    const fresh = await open()
    await fresh.exec(RESET_SQL)
  }
}

function errInfo(e, offset = 0, base = '') {
  const pos = Number(e && e.position) || 0
  let line = null
  if (pos && base) {
    const upto = base.slice(0, offset + pos - 1)
    line = upto.split('\n').length
  }
  return {
    message: (e && e.message) || String(e),
    code: e && e.code, detail: e && e.detail, hint: e && e.hint, constraint: e && e.constraint,
    table: e && e.table, column: e && e.column, line,
  }
}

// rowMode 'array' — bir xil nomli ustunlar (a.id, b.id) ko‘rinishda yo‘qolmasin; testlar uchun obyektlar ham beriladi
function shape(r, sql) {
  const fields = (r.fields || []).map(f => ({ name: f.name, type: f.dataTypeID }))
  const arr = r.rows || []
  const rows = arr.map(a => Array.isArray(a) ? Object.fromEntries(fields.map((f, i) => [f.name, a[i]])) : a)
  return {
    command: commandOf(sql),
    fields,
    rows,
    cells: arr.map(a => Array.isArray(a) ? a : fields.map(f => a[f.name])),
    rowCount: fields.length ? arr.length : (r.affectedRows || 0),
  }
}

/** Buyruqlarni psql kabi bittalab bajaradi; birinchi xatoda to‘xtaydi. */
async function runScript(d, src, { stopOnError = true } = {}) {
  const results = []
  for (const st of splitSql(src || '')) {
    try {
      const rs = await d.exec(st.sql, { rowMode: 'array' })
      const last = rs[rs.length - 1] || { rows: [], fields: [] }
      results.push({ sql: st.sql, line: st.line, ...shape(last, st.sql) })
    } catch (e) {
      const info = errInfo(e, st.offset, src)
      results.push({ sql: st.sql, line: info.line || st.line, error: info })
      if (stopOnError) break
    }
  }
  return results
}

export async function handle(msg) {
  const { op } = msg
  if (op === 'init') { await open(); const r = await db.query('show server_version'); return { version: r.rows[0].server_version } }
  if (op === 'run') {
    // toza baza → sxema (mashqning tayyor qismi) → foydalanuvchi SQL’i
    await reset()
    const d = await open()
    if (msg.schema) {
      const s = await runScript(d, msg.schema)
      const bad = s.find(x => x.error)
      if (bad) return { schemaError: bad.error, results: [] }
    }
    // psql kabi: xatodan keyin ham keyingi buyruqlar bajariladi (ON_ERROR_STOP o‘chiq)
    const results = msg.sql ? await runScript(d, msg.sql, { stopOnError: false }) : []
    // COMMIT unutilgan bo‘lsa — psql’dan chiqqandagi kabi bekor qilinadi (foydalanuvchiga aytamiz)
    let rolledBack = false
    if (d.isInTransaction()) { rolledBack = true; try { await d.exec('ROLLBACK') } catch { /* */ } }
    return { results, rolledBack }
  }
  if (op === 'query') {
    const d = await open()
    try {
      const r = await d.query(msg.sql, msg.params || [])
      return { ok: true, result: shape(r, msg.sql) }
    } catch (e) { return { ok: false, error: errInfo(e) } }
  }
  if (op === 'exec') {
    const d = await open()
    const results = await runScript(d, msg.sql)
    const bad = results.find(x => x.error)
    return bad ? { ok: false, error: bad.error } : { ok: true, result: results }
  }
  throw new Error('noma’lum amal: ' + op)
}
