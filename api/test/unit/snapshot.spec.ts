import { describe, expect, it } from 'vitest'
import { emptySnapshot, merge, sanitize, Snapshot, totalXp } from '../../src/progress/snapshot.js'

const NOW = Date.UTC(2026, 11, 2, 10)
const T = Date.UTC(2026, 11, 1)
const catalog = { exercises: { '2.1': 10, 't2:5.3': 30 }, chapters: ['2', 't2:5'] }
const snap = (p: Partial<Snapshot>): Snapshot => ({ ...emptySnapshot(), ...p })

describe('sanitize', () => {
  it('noma’lum mashq va boblarni tashlaydi, XP’ni katalog bo‘yicha cheklaydi', () => {
    const s = sanitize(snap({ ex: { '2.1': { s: 'done', xp: 500, at: T }, '9.9': { s: 'done', xp: 10 } }, read: { '2': T, '99': T } }), catalog, NOW)
    expect(s.ex).toEqual({ '2.1': { s: 'done', xp: 10, at: T } })
    expect(s.read).toEqual({ '2': T })
  })
  it('kelajakdagi va juda eski vaqtlarni, noto‘g‘ri kunlarni tashlaydi', () => {
    const s = sanitize(snap({
      read: { '2': NOW + 3 * 864e5 }, ach: { first: T, 'BAD KEY': T, old: 1000 },
      days: { '2026-12-02': 40, '2026-12-09': 10, 'kecha': 5, '2024-01-01': 3, '2026-12-01': 99999 },
    }), catalog, NOW)
    expect(s.read).toEqual({})
    expect(s.ach).toEqual({ first: T })
    expect(s.days).toEqual({ '2026-12-02': 40, '2026-12-01': 5000 })
  })
  it('done bo‘lsa XP kamida 1, runs chegaralanadi', () => {
    const s = sanitize(snap({ ex: { '2.1': { s: 'done' } }, runs: 1e12 }), catalog, NOW)
    expect(s.ex['2.1'].xp).toBe(1)
    expect(s.runs).toBe(10_000_000)
  })
})

describe('merge', () => {
  it('mashq: done ustun, keyin XP; javob ko‘rilgan belgisi saqlanadi', () => {
    const a = snap({ ex: { x: { s: 'review', rev: true }, y: { s: 'done', xp: 10 }, z: { s: 'done', xp: 5 } } })
    const b = snap({ ex: { x: { s: 'done', xp: 5, rev: true }, y: { s: 'review' }, z: { s: 'done', xp: 20 } } })
    const m = merge(a, b)
    expect(m.ex.x).toEqual({ s: 'done', xp: 5, rev: true })
    expect(m.ex.y).toEqual({ s: 'done', xp: 10 })
    expect(m.ex.z.xp).toBe(20)
  })
  it('bajarilmagan mashqda rev ikkala tomondan', () => {
    expect(merge(snap({ ex: { x: { s: 'review' } } }), snap({ ex: { x: { rev: true } } })).ex.x).toEqual({ s: 'review', rev: true })
  })
  it('o‘qish/yutuq — eng erta, kunlar va runs — eng katta', () => {
    const m = merge(snap({ read: { a: 5, b: 9 }, ach: { f: 3 }, days: { d: 10 }, runs: 4 }), snap({ read: { a: 7 }, ach: { f: 2, g: 8 }, days: { d: 30, e: 5 }, runs: 2 }))
    expect(m.read).toEqual({ a: 5, b: 9 })
    expect(m.ach).toEqual({ f: 2, g: 8 })
    expect(m.days).toEqual({ d: 30, e: 5 })
    expect(m.runs).toBe(4)
  })
  it('idempotent va tartibga bog‘liq emas (asosiy maydonlar)', () => {
    const a = snap({ ex: { x: { s: 'done', xp: 10 } }, read: { r: 3 }, days: { d: 4 }, runs: 1 })
    const b = snap({ ex: { y: { s: 'review' } }, read: { r: 2 }, days: { d: 9 }, runs: 5 })
    expect(merge(a, b)).toEqual(merge(b, a))
    expect(merge(merge(a, b), b)).toEqual(merge(a, b))
  })
  it('totalXp — mashqlar + 15 × o‘qilgan boblar', () => {
    expect(totalXp(snap({ ex: { a: { xp: 10 }, b: { xp: 20 } }, read: { x: 1, y: 2 } }))).toBe(60)
  })
})
