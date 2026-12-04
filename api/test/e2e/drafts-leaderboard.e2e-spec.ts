import { INestApplication } from '@nestjs/common'
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { api, createTestApp, registerUser } from '../helpers.js'

let app: INestApplication
beforeAll(async () => { app = await createTestApp() })
afterAll(async () => { await app.close() })
const S = { 'Sec-Fetch-Site': 'same-origin' }

describe('qoralamalar', () => {
  it('saqlash, olish, ro‘yxat, o‘chirish', async () => {
    const u = await registerUser(app)
    const put = await api(app, u).put('/api/v1/drafts/ex:t2:8.4').set(S).send({ code: 'function signJwt() {}' })
    expect(put.status).toBe(200)
    expect((await api(app, u).get('/api/v1/drafts/ex:t2:8.4')).body.code).toBe('function signJwt() {}')
    await api(app, u).put('/api/v1/drafts/ex:t2:8.4').set(S).send({ code: 'v2' })
    expect((await api(app, u).get('/api/v1/drafts/ex:t2:8.4')).body.code).toBe('v2')
    const list = await api(app, u).get('/api/v1/drafts')
    expect(list.body).toEqual([expect.objectContaining({ key: 'ex:t2:8.4', size: 2 })])
    expect((await api(app, u).delete('/api/v1/drafts/ex:t2:8.4').set(S)).status).toBe(204)
    expect((await api(app, u).get('/api/v1/drafts/ex:t2:8.4')).status).toBe(404)
  })
  it('boshqa foydalanuvchi qoralamasini ko‘rmaydi', async () => {
    const a = await registerUser(app), b = await registerUser(app)
    await api(app, a).put('/api/v1/drafts/ex:1.1').set(S).send({ code: 'maxfiy' })
    expect((await api(app, b).get('/api/v1/drafts/ex:1.1')).status).toBe(404)
  })
  it('kalit va hajm tekshiruvi', async () => {
    const u = await registerUser(app)
    expect((await api(app, u).put('/api/v1/drafts/..%2F..%2Fetc').set(S).send({ code: 'x' })).status).toBe(400)
    expect((await api(app, u).put('/api/v1/drafts/ex:1.1').set(S).send({ code: 'x'.repeat(65 * 1024) })).status).toBe(400)
    const huge = await api(app, u).put('/api/v1/drafts/ex:1.1').set(S).set('content-type', 'application/json').send(JSON.stringify({ code: 'x'.repeat(600 * 1024) }))
    expect(huge.status).toBe(413)
    expect(huge.headers['content-type']).toContain('application/problem+json')
  })
})

describe('reyting', () => {
  it('ochiq, faqat roziligi borlar, o‘z o‘rni', async () => {
    const top = await registerUser(app, { displayName: 'Lider' })
    const mid = await registerUser(app, { displayName: 'Ikkinchi' })
    const hidden = await registerUser(app, { displayName: 'Yashirin' })
    const today = new Date().toISOString().slice(0, 10)
    await api(app, top).post('/api/v1/progress/sync').set(S).send({ v: 1, days: { [today]: 4000 }, ex: { '2.1': { s: 'done', xp: 10 } } })
    await api(app, mid).post('/api/v1/progress/sync').set(S).send({ v: 1, days: { [today]: 3000 } })
    await api(app, hidden).post('/api/v1/progress/sync').set(S).send({ v: 1, days: { [today]: 4500 } })
    await api(app, hidden).patch('/api/v1/me').set(S).send({ showInLeaderboard: false })

    const anon = await request(app.getHttpServer()).get('/api/v1/leaderboard?period=week&limit=5')
    expect(anon.status).toBe(200)
    expect(anon.body.me).toBe(null)
    const names = anon.body.top.map((r: { name: string }) => r.name)
    expect(names.slice(0, 2)).toEqual(['Lider', 'Ikkinchi'])
    expect(names).not.toContain('Yashirin')
    expect(anon.body.top[0]).toMatchObject({ rank: 1, xp: 4000, solved: 1 })

    const mine = await api(app, mid).get('/api/v1/leaderboard?period=week')
    expect(mine.body.me).toEqual({ rank: 2, xp: 3000, solved: 0 })
    expect(mine.body.top.find((r: { isMe: boolean }) => r.isMe).name).toBe('Ikkinchi')
    const hid = await api(app, hidden).get('/api/v1/leaderboard')
    expect(hid.body.me).toMatchObject({ rank: null, xp: 4500 })
    expect((await request(app.getHttpServer()).get('/api/v1/leaderboard?period=month')).status).toBe(400)
  })
})

describe('umumiy', () => {
  it('health, xavfsizlik header’lari va problem formati', async () => {
    const live = await request(app.getHttpServer()).get('/api/health/live')
    expect(live.status).toBe(200)
    expect((await request(app.getHttpServer()).get('/api/health/ready')).body.status).toBe('ok')
    expect(live.headers['x-content-type-options']).toBe('nosniff')
    expect(live.headers['strict-transport-security']).toBeTruthy()
    expect(live.headers['x-powered-by']).toBeUndefined()
    expect(live.headers['x-request-id']).toBeTruthy()
    const nf = await request(app.getHttpServer()).get('/api/v1/yoq')
    expect(nf.status).toBe(404)
    expect(nf.body).toMatchObject({ status: 404, title: 'Not Found' })
    const bad = await request(app.getHttpServer()).post('/api/v1/auth/login').set('content-type', 'application/json').send('{"email":')
    expect(bad.status).toBe(400)
    expect(bad.body.detail).toBe('JSON formati noto‘g‘ri')
  })
})
