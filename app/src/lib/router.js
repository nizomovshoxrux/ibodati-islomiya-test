import { reactive } from 'vue'

export const route = reactive({ name: 'home', vol: null, ch: null, sec: null, ex: null, hash: '' })

function parse(raw) {
  const h = decodeURIComponent((raw || '').replace(/^#/, ''))
  let m
  if (!h) return { name: 'home' }
  if (h === 'mashqlar') return { name: 'exercises' }
  if ((m = h.match(/^mashqlar-t(\d+)$/))) return { name: 'exercises', vol: Number(m[1]) }
  if ((m = h.match(/^mashqlar-(\d+)-(\d+)$/))) return { name: 'exercises', vol: 1, ex: `${m[1]}.${m[2]}` }
  if ((m = h.match(/^mashqlar-t(\d+)-(\d+)-(\d+)$/))) return { name: 'exercises', vol: Number(m[1]), ex: `t${m[1]}:${m[2]}.${m[3]}` }
  if (h === 'konsol') return { name: 'playground' }
  if (h === 'reyting') return { name: 'leaderboard' }
  if (h === 'yutuqlar') return { name: 'home', sec: 'yutuqlar' }
  if ((m = h.match(/^tom-(\d+)$/))) return { name: 'volume', vol: Number(m[1]) }
  if ((m = h.match(/^bob-(\d+)(?:-([A-Za-z0-9-]+))?$/))) return { name: 'chapter', vol: 1, ch: Number(m[1]), sec: m[2] || null }
  if ((m = h.match(/^t(\d+)-bob-(\d+)(?:-([A-Za-z0-9-]+))?$/))) return { name: 'chapter', vol: Number(m[1]), ch: Number(m[2]), sec: m[3] || null }
  return { name: 'home' }
}
function apply() {
  const r = parse(location.hash)
  Object.assign(route, { name: 'home', vol: null, ch: null, sec: null, ex: null }, r, { hash: location.hash })
}
apply()
window.addEventListener('hashchange', apply)

export function go(hash) {
  if (!hash.startsWith('#')) hash = '#' + hash
  if (hash === '#') hash = ''
  if (location.hash === hash || (hash === '' && !location.hash)) apply()
  else location.hash = hash
}
export const chHash = (vol, num, sec) => (vol === 1 ? `#bob-${num}` : `#t${vol}-bob-${num}`) + (sec ? '-' + sec : '')
export const volHash = vol => '#tom-' + vol
export const exHash = id => {
  if (id[0] === 't') { const [v, rest] = id.slice(1).split(':'); return `#mashqlar-t${v}-${rest.replace('.', '-')}` }
  return '#mashqlar-' + id.replace('.', '-')
}
export const exAnchor = id => 'x-' + id.replace(/[.:]/g, '-')
export const exInChapter = (vol, num, id) => chHash(vol, num, exAnchor(id))
