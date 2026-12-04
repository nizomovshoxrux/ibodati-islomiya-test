import { INestApplication } from '@nestjs/common'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { api, createTestApp, registerUser } from '../helpers.js'

let app: INestApplication
beforeAll(async () => { app = await createTestApp() })
afterAll(async () => { await app.close() })

const T = Date.UTC(2026, 10, 30)
const S = { 'Sec-Fetch-Site': 'same-origin' }

describe('progress', () => {
  it('autentifikatsiyasiz — 401', async () => {
    expect((await api(app).get('/api/v1/progress')).status).toBe(401)
  })
  it('ikki qurilma: holatlar birlashadi, server haqiqat manbai', async () => {
    const u = await registerUser(app)
    const laptop = await api(app, u).post('/api/v1/progress/sync').set(S).send({
      v: 1, ex: { '2.1': { s: 'done', xp: 10, at: T }, 't2:5.3': { s: 'review', at: T } }, read: { '2': T }, days: { '2026-11-30': 25 }, runs: 12, ach: { first: T },
    })
    expect(laptop.status).toBe(200)
    const phone = await api(app, u).post('/api/v1/progress/sync').set(S).send({
      v: 1, ex: { 't2:5.3': { s: 'done', xp: 30, at: T + 1000, auto: true }, '2.2': { rev: true } }, read: { '2': T + 5000, 't2:5': T }, days: { '2026-11-30': 10, '2026-12-01': 30 }, runs: 3,
    })
    expect(phone.status).toBe(200)
    expect(phone.body.ex['2.1']).toEqual({ s: 'done', xp: 10, at: T })
    expect(phone.body.ex['t2:5.3']).toMatchObject({ s: 'done', xp: 30, auto: true })
    expect(phone.body.ex['2.2']).toEqual({ rev: true })
    expect(phone.body.read).toEqual({ '2': T, 't2:5': T })
    expect(phone.body.days).toEqual({ '2026-11-30': 25, '2026-12-01': 30 })
    expect(phone.body.runs).toBe(12)
    const got = await api(app, u).get('/api/v1/progress')
    expect(got.body).toEqual(phone.body)
  })
  it('sinxron idempotent', async () => {
    const u = await registerUser(app)
    const body = { v: 1, ex: { '3.1': { s: 'done', xp: 10, at: T } }, read: { '3': T } }
    const a = await api(app, u).post('/api/v1/progress/sync').set(S).send(body)
    const b = await api(app, u).post('/api/v1/progress/sync').set(S).send(body)
    expect(b.body).toEqual(a.body)
  })
  it('katalog bo‘yicha tozalash: soxta XP va noma’lum mashq', async () => {
    const u = await registerUser(app)
    const r = await api(app, u).post('/api/v1/progress/sync').set(S).send({ v: 1, ex: { 't2:8.4': { s: 'done', xp: 1000 }, 'hack.1': { s: 'done', xp: 1000 } } })
    expect(r.body.ex).toEqual({ 't2:8.4': { s: 'done', xp: 30 } })
  })
  it('noto‘g‘ri turlar va juda katta payload — 400', async () => {
    const u = await registerUser(app)
    expect((await api(app, u).post('/api/v1/progress/sync').set(S).send({ v: 1, ex: { '2.1': { xp: 'ko‘p' } } })).status).toBe(400)
    const many = Object.fromEntries(Array.from({ length: 501 }, (_, i) => ['k' + i, T]))
    expect((await api(app, u).post('/api/v1/progress/sync').set(S).send({ v: 1, read: many })).status).toBe(400)
  })
  it('foydalanuvchilar ajratilgan va reset', async () => {
    const a = await registerUser(app), b = await registerUser(app)
    await api(app, a).post('/api/v1/progress/sync').set(S).send({ v: 1, ex: { '2.1': { s: 'done', xp: 10 } } })
    expect((await api(app, b).get('/api/v1/progress')).body.ex).toEqual({})
    expect((await api(app, a).delete('/api/v1/progress').set(S)).status).toBe(204)
    expect((await api(app, a).get('/api/v1/progress')).body.ex).toEqual({})
  })
})
