/* Mashq qoralamalari: avval brauzerda, kirgan bo‘lsa — serverga ham (qurilmalar orasida). */
import { api, auth, BACKEND } from './backend.js'

const lk = id => 'fq-draft:' + id
const tk = id => 'fq-draft-at:' + id
const sk = id => 'ex:' + id
const timers = {}

export function loadDraft(id) {
  try { return localStorage.getItem(lk(id)) } catch { return null }
}

export function saveDraft(id, value) {
  try {
    localStorage.setItem(lk(id), value)
    localStorage.setItem(tk(id), String(Date.now()))
  } catch { /* ignore */ }
  if (!BACKEND || !auth.user) return
  clearTimeout(timers[id])
  timers[id] = setTimeout(() => {
    api('/drafts/' + encodeURIComponent(sk(id)), { method: 'PUT', body: { code: value.slice(0, 64 * 1024) } }).catch(() => {})
  }, 1500)
}

/** Serverdagi versiya yangiroq bo‘lsa — uni qaytaradi (va brauzerga yozadi), aks holda null. */
export async function pullDraft(id) {
  if (!BACKEND || !auth.user) return null
  try {
    const d = await api('/drafts/' + encodeURIComponent(sk(id)))
    let localAt = 0
    try { localAt = Number(localStorage.getItem(tk(id))) || 0 } catch { /* ignore */ }
    if (Date.parse(d.updatedAt) <= localAt) return null
    try {
      localStorage.setItem(lk(id), d.code)
      localStorage.setItem(tk(id), String(Date.parse(d.updatedAt)))
    } catch { /* ignore */ }
    return d.code
  } catch {
    return null
  }
}

/** Chiqishda: bu qurilmadagi qoralamalarni tozalash (keyingi foydalanuvchi ko‘rmasin). */
export function clearLocalDrafts() {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith('fq-draft') || k.startsWith('fq-pg:')) localStorage.removeItem(k)
  } catch { /* ignore */ }
}
