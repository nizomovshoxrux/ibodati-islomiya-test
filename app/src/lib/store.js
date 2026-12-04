import { reactive, shallowRef, computed, watch, markRaw } from 'vue'
import { VOLUMES, volByN, exVol, readKey } from './volumes.js'
import { BACKEND, auth, api } from './backend.js'

/* ---------------- content (one JSON per volume, loaded lazily) ---------------- */
export const vdata = reactive({})
const vload = {}
export const contentError = shallowRef(null)
export function loadVolume(n) {
  const v = volByN(n)
  if (!v || !v.file) return Promise.resolve(null)
  if (vdata[n]) return Promise.resolve(vdata[n])
  if (!vload[n]) {
    vload[n] = fetch(v.file).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json() }).then(d => {
      for (const c of d.chapters) c.vol = n
      vdata[n] = markRaw(d)
      return vdata[n]
    }).catch(e => { if (n === 1) contentError.value = e; vload[n] = null; return null })
  }
  return vload[n]
}
export const content = computed(() => vdata[1] || null)          // app is "ready" once volume 1 is in
export const loadedVols = computed(() => VOLUMES.filter(v => vdata[v.n]).map(v => v.n))

export const volChapters = v => (vdata[v] ? vdata[v].chapters : [])
export const volStudy = v => volChapters(v).filter(c => c.exercises.length)
export const chapterOf = (v, num) => volChapters(v).find(c => c.num === num)
export const exerciseById = id => { const d = vdata[exVol(id)]; return d ? d.exercises[id] : null }
export const volExerciseIds = v => volChapters(v).flatMap(c => c.exercises)
export const allExerciseIds = computed(() => loadedVols.value.flatMap(volExerciseIds))
export const allStudy = computed(() => loadedVols.value.flatMap(volStudy))
export const searchIndex = computed(() => loadedVols.value.flatMap(v => vdata[v].search.map(e => ({ ...e, v }))))
// planned station list for a volume, merged with the chapters that are already written
export function stationsOf(v) {
  const vol = volByN(v)
  const written = volChapters(v)
  if (!vol.plan) return written.map(c => ({ num: c.num, short: c.short, ch: c }))
  return vol.plan.map(([num, short]) => { const ch = written.find(c => c.num === num); return { num, short: ch ? ch.short : short, ch: ch || null } })
}

export const ZONES = {
  blue: { name: 'Poydevor va ma’lumotnoma', css: 'var(--blue-s)', bg: 'var(--blue-bg)' },
  teal: { name: 'Framework', css: 'var(--teal-s)', bg: 'var(--teal-bg)' },
  navy: { name: 'Muhandislik', css: 'var(--navy-z)', bg: 'var(--navy-bg)' },
  coral: { name: 'Xavfsizlik', css: 'var(--coral-s)', bg: 'var(--coral-bg)' },
}
export const zoneOf = ch => ZONES[ch && ch.zone] || ZONES.blue

/* ---------------- progress ---------------- */
const KEY = 'fq-progress-v1'
const blank = () => ({ v: 1, ex: {}, read: {}, days: {}, runs: 0, ach: {} })
function readLocal() {
  try {
    const s = localStorage.getItem(KEY)
    if (s) { const d = JSON.parse(s); delete d.updatedAt; return { ...blank(), ...d } }
  } catch { /* storage unavailable */ }
  return blank()
}
export const P = reactive(readLocal())
export const profile = reactive({ name: '', synced: false })
/** Server bilan sinxron holati: off | syncing | ok | error | offline */
export const sync = reactive({ state: 'off', at: 0 })

/** Bu brauzerdagi progressni tozalash (chiqishda yoki boshqa hisobga o‘tishda). */
export function resetLocalProgress() {
  const b = blank()
  for (const k of Object.keys(P)) delete P[k]
  Object.assign(P, b)
  try { localStorage.setItem(KEY, JSON.stringify(P)) } catch { /* ignore */ }
}

export const XP_BY_LVL = { 'oson': 10, 'o‘rta': 20, 'qiyin': 30 }
export const READ_XP = 15
export const DAILY_GOAL = 40
export const LEVELS = [
  [0, 'Boshlovchi'], [60, 'Izlanuvchi'], [150, 'Quruvchi'], [280, 'Kod yozuvchi'], [450, 'Muhandis'],
  [680, 'Katta muhandis'], [960, 'Arxitektor'], [1300, 'Usta'], [1700, 'Mentor'], [2200, 'Ekspert'],
  [2800, 'Full-stack muhandis'], [3500, 'Tizim arxitektori'], [4300, 'Murabbiy'], [5200, 'Afsona'],
]
export const xpFor = id => XP_BY_LVL[(exerciseById(id) || {}).lvl] || 10

export function dayKey(d = new Date()) {
  const p = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export const xpTotal = computed(() =>
  Object.values(P.ex).reduce((s, e) => s + (e.xp || 0), 0) + Object.keys(P.read).length * READ_XP)

export const level = computed(() => {
  const xp = xpTotal.value
  let i = 0
  while (i + 1 < LEVELS.length && xp >= LEVELS[i + 1][0]) i++
  const from = LEVELS[i][0]
  const to = i + 1 < LEVELS.length ? LEVELS[i + 1][0] : from
  return { idx: i, n: i + 1, name: LEVELS[i][1], from, to, xp, pct: to > from ? (xp - from) / (to - from) : 1, next: LEVELS[i + 1] ? LEVELS[i + 1][1] : null }
})

export const todayXp = computed(() => P.days[dayKey()] || 0)

export const streak = computed(() => {
  const d = new Date()
  if (!P.days[dayKey(d)]) d.setDate(d.getDate() - 1)
  let n = 0
  while (P.days[dayKey(d)]) { n++; d.setDate(d.getDate() - 1) }
  return n
})

export const isDone = id => !!(P.ex[id] && P.ex[id].s === 'done')
export const doneIds = computed(() => Object.keys(P.ex).filter(isDone))
export const doneCount = computed(() => doneIds.value.length)
export const readCount = computed(() => Object.keys(P.read).length)
export const isRead = ch => !!P.read[readKey(ch.vol || 1, ch.num)]

export function chapterProgress(ch) {
  const ids = ch.exercises
  const done = ids.filter(isDone).length
  const read = isRead(ch)
  const units = ids.length + 1
  return { done, total: ids.length, read, pct: (done + (read ? 1 : 0)) / units, complete: read && done === ids.length }
}
export function volProgress(v) {
  const ch = volStudy(v)
  if (!ch.length) return { pct: 0, done: 0, total: 0, read: 0, chapters: 0 }
  const units = ch.reduce((s, c) => s + c.exercises.length + 1, 0)
  const done = ch.reduce((s, c) => s + c.exercises.filter(isDone).length, 0)
  const read = ch.filter(isRead).length
  return { pct: (done + read) / units, done, total: ch.reduce((s, c) => s + c.exercises.length, 0), read, chapters: ch.length }
}
export const overallPct = computed(() => {
  const ch = allStudy.value
  if (!ch.length) return 0
  const units = ch.reduce((s, c) => s + c.exercises.length + 1, 0)
  const got = ch.reduce((s, c) => s + c.exercises.filter(isDone).length + (isRead(c) ? 1 : 0), 0)
  return got / units
})

/* where to continue: last visited chapter, else first unfinished */
export const lastVisit = reactive(readLast())
function readLast() {
  try {
    const d = JSON.parse(localStorage.getItem('fq-last') || 'null') || {}
    return { vol: d.vol || 1, ch: d.ch ?? null, sec: d.sec || null }
  } catch { return { vol: 1, ch: null, sec: null } }
}
export function rememberVisit(vol, ch, sec) {
  lastVisit.vol = vol
  lastVisit.ch = ch
  lastVisit.sec = sec || null
  try { localStorage.setItem('fq-last', JSON.stringify(lastVisit)) } catch { /* ignore */ }
}
export const currentChapter = computed(() => {
  const list = volStudy(vdata[lastVisit.vol] ? lastVisit.vol : 1)
  if (lastVisit.ch != null) {
    const c = list.find(c => c.num === lastVisit.ch)
    if (c && !chapterProgress(c).complete) return c
  }
  const all = allStudy.value
  if (!all.length) return null
  return list.find(c => !chapterProgress(c).complete) || all.find(c => !chapterProgress(c).complete) || all[all.length - 1]
})

/* ---------------- UI bus: toasts & confetti ---------------- */
let seq = 0
export const bus = reactive({ toasts: [], confetti: 0, xpBump: 0, levelUp: null })
export function toast(t) {
  const id = ++seq
  bus.toasts.push({ id, kind: 'info', ...t })
  if (bus.toasts.length > 4) bus.toasts.shift()
  setTimeout(() => dismiss(id), t.ms || 4200)
  return id
}
export function dismiss(id) {
  const i = bus.toasts.findIndex(t => t.id === id)
  if (i >= 0) bus.toasts.splice(i, 1)
}

/* ---------------- actions ---------------- */
function addDay(xp) {
  const k = dayKey()
  P.days[k] = (P.days[k] || 0) + xp
}

function afterGain(gained, label) {
  const before = LEVELS.findLastIndex(l => xpTotal.value - gained >= l[0])
  if (gained > 0) {
    bus.xpBump++
    toast({ kind: 'xp', title: `+${gained} XP`, text: label })
  }
  const lv = level.value
  if (lv.idx > before) {
    bus.levelUp = { n: lv.n, name: lv.name, t: Date.now() }
    toast({ kind: 'level', icon: 'sparkle', title: `${lv.n}-daraja: ${lv.name}`, text: 'Yangi darajaga ko‘tarildingiz', ms: 6500 })
    bus.confetti++
  }
  checkAchievements()
}

/** quality: 1 full, 0.5 partial. Revealed answers halve XP. */
export function award(id, { quality = 1, label } = {}) {
  const rec = P.ex[id] || {}
  const xp = Math.max(1, Math.round(xpFor(id) * quality * (rec.rev ? 0.5 : 1)))
  if (rec.s === 'done' && (rec.xp || 0) >= xp) return 0
  const gained = Math.max(0, xp - (rec.xp || 0))
  P.ex[id] = { ...rec, s: 'done', xp: Math.max(xp, rec.xp || 0), at: Date.now(), q: quality, auto: !!(label && label.auto) }
  addDay(gained)
  if (quality === 1) bus.confetti++
  afterGain(gained, `Mashq ${id.replace(/^t(\d+):/, '$1-tom, ')} bajarildi`)
  return gained
}
export function markAuto(id) {
  if (P.ex[id]) P.ex[id] = { ...P.ex[id], auto: true }
}
export function markRevealed(id) {
  const rec = P.ex[id] || {}
  if (rec.s !== 'done' && !rec.rev) P.ex[id] = { ...rec, rev: true }
}
export function markReview(id) {
  const rec = P.ex[id] || {}
  if (rec.s !== 'done') P.ex[id] = { ...rec, s: 'review', at: Date.now() }
}
export function markRead(vol, num) {
  const k = readKey(vol, num)
  if (P.read[k]) return 0
  P.read[k] = Date.now()
  addDay(READ_XP)
  afterGain(READ_XP, `${vol}-tom, ${num}-bob o‘qildi`)
  return READ_XP
}
export function countRun() {
  P.runs = (P.runs || 0) + 1
  if (P.runs === 10 || P.runs === 1) checkAchievements()
}

/* ---------------- achievements ---------------- */
const chDone = (v, n) => {
  const c = chapterOf(v, n)
  return !!c && c.exercises.length > 0 && c.exercises.every(isDone)
}
const volDone = v => { const p = volProgress(v); return p.chapters > 0 && p.pct >= 0.999 }
export const ACHIEVEMENTS = [
  { id: 'first', icon: 'flag', title: 'Birinchi qadam', text: 'Birinchi mashqni bajaring', ok: () => doneCount.value >= 1 },
  { id: 'console', icon: 'terminal', title: 'Konsol kashfiyotchisi', text: 'Kodni 10 marta ishga tushiring', ok: () => (P.runs || 0) >= 10 },
  { id: 'green', icon: 'check', title: 'Testlar yashil', text: 'Avtomatik tekshiruvdan birinchi marta o‘ting', ok: () => Object.values(P.ex).some(e => e.auto) },
  { id: 'streak3', icon: 'flame', title: 'Uch kun ketma-ket', text: '3 kunlik seriya', ok: () => streak.value >= 3 },
  { id: 'streak7', icon: 'calendar', title: 'Bir hafta seriya', text: '7 kunlik seriya', ok: () => streak.value >= 7 },
  { id: 'reader', icon: 'book', title: 'Kitobxon', text: '5 ta bobni o‘qing', ok: () => readCount.value >= 5 },
  { id: 'indep', icon: 'compass', title: 'Mustaqil', text: '10 ta mashqni javobga qaramay bajaring', ok: () => Object.values(P.ex).filter(e => e.s === 'done' && !e.rev).length >= 10 },
  { id: 'js', icon: 'braces', title: 'JavaScript poydevori', text: '2-bobning barcha mashqlari', ok: () => chDone(1, 2) },
  { id: 'vue', icon: 'layers', title: 'Vue ustasi', text: '4 va 5-bob mashqlari', ok: () => chDone(1, 4) && chDone(1, 5) },
  { id: 'nuxt', icon: 'server', title: 'Nuxt quruvchisi', text: '6-bob mashqlari', ok: () => chDone(1, 6) },
  { id: 'sec', icon: 'shield', title: 'Xavfsizlik qo‘riqchisi', text: '9-bob mashqlari', ok: () => chDone(1, 9) },
  { id: 'half', icon: 'target', title: 'Yarim yo‘l', text: '1-tomning 50 foizi', ok: () => volProgress(1).pct >= 0.5 },
  { id: 'all', icon: 'trophy', title: 'Frontend tugadi', text: '1-tomning barcha bob va mashqlari', ok: () => volDone(1) },
  { id: 'node', icon: 'server', title: 'Node.js ichidan', text: '2-tom: 1–2-boblar mashqlari', ok: () => chDone(2, 1) && chDone(2, 2) },
  { id: 'rest', icon: 'code', title: 'API dizayneri', text: '2-tom: HTTP va REST bobi', ok: () => chDone(2, 3) },
  { id: 'nest', icon: 'layers', title: 'NestJS arxitektori', text: '2-tom: NestJS boblari (5–7)', ok: () => chDone(2, 5) && chDone(2, 6) && chDone(2, 7) },
  { id: 'apisec', icon: 'shield', title: 'API qo‘riqchisi', text: '2-tom: auth, ruxsat va xavfsizlik', ok: () => chDone(2, 8) && chDone(2, 9) && chDone(2, 10) },
  { id: 'fullstack', icon: 'trophy', title: 'Full-stack', text: '1 va 2-tomlar to‘liq', ok: () => volDone(1) && volDone(2) },
]
export function checkAchievements() {
  if (!vdata[1]) return
  for (const a of ACHIEVEMENTS) {
    if (!P.ach[a.id] && a.ok()) {
      P.ach[a.id] = Date.now()
      toast({ kind: 'ach', title: a.title, text: 'Yutuq ochildi', icon: a.icon, ms: 5200 })
      bus.confetti++
    }
  }
}

/* ---------------- persistence ---------------- */
let saveT
watch(P, () => {
  clearTimeout(saveT)
  saveT = setTimeout(() => {
    try { localStorage.setItem(KEY, JSON.stringify({ ...P, updatedAt: Date.now() })) } catch { /* ignore */ }
  }, 300)
}, { deep: true })

export function mergeProgress(remote) {
  if (!remote || typeof remote !== 'object') return
  for (const [id, r] of Object.entries(remote.ex || {})) {
    const l = P.ex[id]
    if (!l) { P.ex[id] = r; continue }
    const score = e => (e.s === 'done' ? 1000 : 0) + (e.xp || 0)
    if (score(r) > score(l)) P.ex[id] = { ...r, rev: l.rev || r.rev }
    else if (r.rev && !l.rev && l.s !== 'done') P.ex[id] = { ...l, rev: true }
  }
  for (const [k, v] of Object.entries(remote.read || {})) if (!P.read[k] || v < P.read[k]) P.read[k] = v
  for (const [k, v] of Object.entries(remote.days || {})) if (!P.days[k] || v > P.days[k]) P.days[k] = v
  for (const [k, v] of Object.entries(remote.ach || {})) if (!P.ach[k]) P.ach[k] = v
  P.runs = Math.max(P.runs || 0, remote.runs || 0)
}

const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))])

export async function startSync() {
  if (BACKEND) return startBackendSync()
  const c = window.claude
  if (!c || typeof c.use !== 'function') return
  let db, user
  try { [db, user] = await Promise.all([c.use('db'), c.use('user')]) } catch { return }
  if (!user) return
  try {
    const nm = await withTimeout(user.name(), 8000)
    if (nm) profile.name = String(nm).trim().split(/\s+/)[0]
  } catch { /* no name */ }
  if (!db) return
  let uid = null
  try { uid = await withTimeout(user.id(), 8000) } catch { /* none */ }
  if (!uid) return
  let ref
  try { ref = db.doc('data/users/' + uid + '/progress') } catch { return }
  try {
    const snap = await withTimeout(ref.get(), 10000)
    if (snap.exists) {
      const d = snap.data()
      if (d && typeof d.json === 'string') mergeProgress(JSON.parse(d.json))
    }
  } catch { /* offline: keep local */ }
  profile.synced = true
  let writing = false, again = false, last = '', stopped = false, t
  const write = async () => {
    if (stopped) return
    if (writing) { again = true; return }
    const json = JSON.stringify(P)
    if (json === last) return
    writing = true
    try {
      await ref.set({ json, updatedAt: Date.now() })
      last = json
    } catch (e) {
      const code = e && e.code
      if (code === 'unavailable') setTimeout(write, 3000 + Math.random() * 2000)
      else { stopped = true; profile.synced = false }
    }
    writing = false
    if (again) { again = false; write() }
  }
  watch(P, () => { clearTimeout(t); t = setTimeout(write, 2500) }, { deep: true })
  write()
}

/* ---------------- backend sync (mustaqil versiya) ---------------- */
const OWNER = 'fq-owner'
let stopWatch = null
let inflight = null
let again = false
let retryT = null

function startBackendSync() {
  watch(() => auth.user && auth.user.id, async id => {
    if (stopWatch) { stopWatch(); stopWatch = null }
    clearTimeout(retryT)
    if (!id) { profile.synced = false; profile.name = ''; sync.state = 'off'; return }
    profile.name = String(auth.user.displayName || '').trim().split(/\s+/)[0]
    let owner = null
    try { owner = localStorage.getItem(OWNER) } catch { /* ignore */ }
    if (owner && owner !== id) resetLocalProgress()          // boshqa hisobning lokal holati aralashmasin
    try { localStorage.setItem(OWNER, id) } catch { /* ignore */ }
    await pushSync()
    let t
    stopWatch = watch(P, () => { clearTimeout(t); t = setTimeout(pushSync, 2500) }, { deep: true })
  }, { immediate: true })
  watch(() => auth.user && auth.user.displayName, n => { if (n) profile.name = String(n).trim().split(/\s+/)[0] })
  // boshqa qurilmadagi o‘zgarishlar: tab’ga qaytganda (30 s dan keyin) va tarmoq tiklanganda tortib olamiz
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && auth.user && Date.now() - (sync.at || 0) > 30_000) pushSync()
  })
  window.addEventListener('online', () => { if (auth.user) pushSync() })
}

/** Brauzer holatini yuboradi, serverdagi birlashtirilgan holatni qabul qiladi. */
export function pushSync() {
  if (!auth.user) return Promise.resolve()
  if (inflight) { again = true; return inflight }
  sync.state = 'syncing'
  inflight = (async () => {
    try {
      const merged = await api('/progress/sync', { method: 'POST', body: { v: 1, ex: P.ex, read: P.read, days: P.days, runs: P.runs || 0, ach: P.ach } })
      mergeProgress(merged)
      sync.state = 'ok'
      sync.at = Date.now()
      profile.synced = true
    } catch (e) {
      sync.state = e && e.offline ? 'offline' : 'error'
      clearTimeout(retryT)
      if (auth.user) retryT = setTimeout(pushSync, 20000)
    }
  })().finally(() => {
    inflight = null
    if (again) { again = false; pushSync() }
  })
  return inflight
}

export function forgetOwner() {
  try { localStorage.removeItem(OWNER) } catch { /* ignore */ }
}
