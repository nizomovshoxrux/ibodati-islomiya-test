/* Backend bilan ishlash: autentifikatsiya, so‘rovlar va token yangilash.
   Mustaqil build’da (VITE_BACKEND=1) yoqiladi; claude.ai artifact’ida o‘chiq. */
import { reactive } from 'vue'

export const BACKEND = import.meta.env.VITE_BACKEND === '1'
const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '') + '/api/v1'

export const auth = reactive({ ready: !BACKEND, user: null, modal: false })

let accessToken = null
let refreshTimer = null
let refreshing = null

export class ApiError extends Error {
  constructor(status, body) {
    super(problemText(body) || `Server xatosi (${status})`)
    this.status = status
    this.code = body && body.code
    this.body = body
  }
}

/** problem+json → o‘qiladigan matn (validatsiya xabarlari bilan). */
export function problemText(body) {
  if (!body || typeof body !== 'object') return ''
  const list = Array.isArray(body.errors) ? body.errors.map(e => String(e).replace(/^[\w.]+: /, '')) : []
  if (list.length) return list.join('. ')
  return body.detail || body.title || ''
}

async function raw(path, { method = 'GET', body, token = accessToken, signal } = {}) {
  const headers = { accept: 'application/json' }
  if (body !== undefined) headers['content-type'] = 'application/json'
  if (token) headers.authorization = 'Bearer ' + token
  let res
  try {
    res = await fetch(BASE + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), credentials: 'include', signal })
  } catch (e) {
    if (e && e.name === 'AbortError') throw e
    throw Object.assign(new ApiError(0, { detail: 'Server bilan aloqa yo‘q. Internetni tekshiring.' }), { offline: true })
  }
  const data = res.status === 204 ? null : await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(res.status, data)
  return data
}

function setSession(data) {
  accessToken = data.accessToken
  auth.user = data.user
  clearTimeout(refreshTimer)
  // token tugashidan bir daqiqa oldin jimgina yangilash
  refreshTimer = setTimeout(() => { refresh().catch(() => {}) }, Math.max(30, data.expiresIn - 60) * 1000)
}

function clearSession() {
  accessToken = null
  auth.user = null
  clearTimeout(refreshTimer)
}

/** Refresh cookie orqali yangi access token. Bir vaqtda faqat bitta so‘rov — tab’lar orasida ham (Web Locks). */
export function refresh() {
  if (refreshing) return refreshing
  const run = async () => {
    try {
      setSession(await raw('/auth/refresh', { method: 'POST', token: null }))
      return true
    } catch (e) {
      if (e.status === 401 || e.status === 403) { clearSession(); return false }
      throw e
    }
  }
  const locked = navigator.locks && navigator.locks.request ? () => navigator.locks.request('qollanma-refresh', run) : run
  refreshing = locked().finally(() => { refreshing = null })
  return refreshing
}

/** Avtorizatsiyali so‘rov: access token eskirgan bo‘lsa — bir marta yangilab qayta urinadi. */
export async function api(path, opts = {}) {
  try {
    return await raw(path, opts)
  } catch (e) {
    if (e.status === 401 && accessToken !== null && (await refresh())) return raw(path, opts)
    throw e
  }
}

export async function initAuth() {
  if (!BACKEND) return
  try { await refresh() } catch { /* server yo‘q — mehmon rejimi */ }
  auth.ready = true
}

export async function login(email, password) {
  setSession(await raw('/auth/login', { method: 'POST', body: { email, password }, token: null }))
  return auth.user
}
export async function register(email, password, displayName) {
  setSession(await raw('/auth/register', { method: 'POST', body: { email, password, displayName }, token: null }))
  return auth.user
}
export async function logout() {
  try { await raw('/auth/logout', { method: 'POST', token: null }) } finally { clearSession() }
}
export async function logoutAll() {
  try { await api('/auth/logout-all', { method: 'POST' }) } finally { clearSession() }
}
export async function changePassword(currentPassword, newPassword) {
  setSession(await api('/auth/password', { method: 'POST', body: { currentPassword, newPassword } }))
}
export async function updateProfile(patch) {
  auth.user = await api('/me', { method: 'PATCH', body: patch })
  return auth.user
}
export async function deleteAccount(password) {
  await api('/me', { method: 'DELETE', body: { password } })
  clearSession()
}
export const isLoggedIn = () => !!auth.user
