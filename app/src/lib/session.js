/* Kirish/chiqish oqimlari: backend + lokal holatni birga boshqaradi. */
import * as backend from './backend.js'
import { resetLocalProgress, forgetOwner, pushSync, checkAchievements } from './store.js'
import { clearLocalDrafts } from './drafts.js'

export async function signIn(email, password) {
  await backend.login(email, password)
}
export async function signUp(email, password, displayName) {
  await backend.register(email, password, displayName)
}
/** Chiqish: sessiya yopiladi va bu qurilmadagi progress/qoralamalar tozalanadi (ular hisobingizda saqlangan). */
export async function signOut({ everywhere = false } = {}) {
  try { await pushSync() } catch { /* ignore */ }
  try {
    if (everywhere) await backend.logoutAll()
    else await backend.logout()
  } finally {
    resetLocalProgress()
    clearLocalDrafts()
    forgetOwner()
    checkAchievements()
  }
}
export async function deleteAccount(password) {
  await backend.deleteAccount(password)
  resetLocalProgress()
  clearLocalDrafts()
  forgetOwner()
}
export async function resetProgressEverywhere() {
  await backend.api('/progress', { method: 'DELETE' })
  resetLocalProgress()
}
