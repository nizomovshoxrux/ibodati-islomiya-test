/* Web Worker: PostgreSQL alohida oqimda — og‘ir yoki tugamaydigan so‘rov sahifani muzlatmaydi,
   host esa vaqt tugaganda worker’ni to‘xtatib, yangisini ishga tushiradi. */
import { handle } from './pg.core.js'

self.onmessage = async e => {
  const { id } = e.data
  try {
    self.postMessage({ id, ok: true, data: await handle(e.data) })
  } catch (err) {
    self.postMessage({ id, ok: false, error: (err && err.message) || String(err) })
  }
}
