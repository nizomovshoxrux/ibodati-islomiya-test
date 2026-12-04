import { INestApplication } from '@nestjs/common'
import pg from 'pg'
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { api, COOKIE, createTestApp, freshIp, PASSWORD, refreshCookieOf, registerUser } from '../helpers.js'

let app: INestApplication
let db: pg.Client
const http = () => request(app.getHttpServer())
const ORIGIN = { 'Sec-Fetch-Site': 'same-origin' }

beforeAll(async () => {
  app = await createTestApp()
  db = new pg.Client({ connectionString: process.env.DATABASE_URL })
  await db.connect()
})
afterAll(async () => { await db.end(); await app.close() })

describe('ro‘yxatdan o‘tish', () => {
  it('201, foydalanuvchi va xavfsiz refresh cookie', async () => {
    const res = await http().post('/api/v1/auth/register').set('X-Forwarded-For', freshIp())
      .send({ email: ' Nodira@Example.UZ ', password: PASSWORD, displayName: 'Nodira' })
    expect(res.status).toBe(201)
    expect(res.body.user).toMatchObject({ email: 'nodira@example.uz', displayName: 'Nodira', showInLeaderboard: true })
    expect(res.body.expiresIn).toBe(900)
    expect(res.body.accessToken.split('.')).toHaveLength(3)
    expect(JSON.stringify(res.body)).not.toContain('passwordHash')
    const cookie = ([] as string[]).concat(res.headers['set-cookie']).find(c => c.startsWith(COOKIE))!
    for (const part of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/api/v1/auth', 'Max-Age=2592000']) expect(cookie).toContain(part)
    const { rows } = await db.query('SELECT password_hash FROM users WHERE email = $1', ['nodira@example.uz'])
    expect(rows[0].password_hash.startsWith('$argon2id$')).toBe(true)
  })
  it('bir xil e-pochta (katta-kichik harf farqi bilan) — 409', async () => {
    const u = await registerUser(app)
    const res = await http().post('/api/v1/auth/register').set('X-Forwarded-For', freshIp()).send({ email: u.email.toUpperCase(), password: PASSWORD, displayName: 'Ikkinchi' })
    expect(res.status).toBe(409)
    expect(res.body.code).toBe('email_taken')
  })
  it('zaif parol — 400 weak_password; ortiqcha maydon — 400', async () => {
    const weak = await http().post('/api/v1/auth/register').set('X-Forwarded-For', freshIp()).send({ email: 'weak@example.uz', password: 'Qisqa-123!', displayName: 'Zaif' })
    expect(weak.status).toBe(400)
    expect(weak.body.code).toBe('weak_password')
    const extra = await http().post('/api/v1/auth/register').set('X-Forwarded-For', freshIp()).send({ email: 'x@example.uz', password: PASSWORD, displayName: 'X1', role: 'admin' })
    expect(extra.status).toBe(400)
    expect(extra.headers['content-type']).toContain('application/problem+json')
  })
})

describe('kirish', () => {
  it('xato parol va yo‘q foydalanuvchi — bir xil javob', async () => {
    const u = await registerUser(app)
    const a = await http().post('/api/v1/auth/login').set('X-Forwarded-For', freshIp()).send({ email: u.email, password: 'xato parol xato parol' })
    const b = await http().post('/api/v1/auth/login').set('X-Forwarded-For', freshIp()).send({ email: 'yoq-' + u.email, password: 'xato parol xato parol' })
    expect(a.status).toBe(401)
    expect(b.status).toBe(401)
    const strip = (x: Record<string, unknown>) => ({ ...x, requestId: undefined })
    expect(strip(a.body)).toEqual(strip(b.body))
  })
  it('to‘g‘ri parol — token, /me ishlaydi', async () => {
    const u = await registerUser(app)
    const res = await http().post('/api/v1/auth/login').set('X-Forwarded-For', freshIp()).send({ email: u.email, password: PASSWORD })
    expect(res.status).toBe(200)
    const me = await http().get('/api/v1/me').set('Authorization', 'Bearer ' + res.body.accessToken)
    expect(me.status).toBe(200)
    expect(me.body.email).toBe(u.email)
  })
  it('token yo‘q / buzilgan — 401', async () => {
    expect((await http().get('/api/v1/me')).body.code).toBe('auth_required')
    const bad = await http().get('/api/v1/me').set('Authorization', 'Bearer aaa.bbb.ccc')
    expect(bad.status).toBe(401)
    expect(bad.body.code).toBe('token_invalid')
  })
  it('brute force — 429 va Retry-After', async () => {
    const ip = freshIp()
    let last = 0, retry: string | undefined
    for (let i = 0; i < 12; i++) {
      const r = await http().post('/api/v1/auth/login').set('X-Forwarded-For', ip).send({ email: 'hujum@example.uz', password: 'taxmin ' + i + ' xxxxxxxxx' })
      last = r.status
      retry = r.headers['retry-after']
    }
    expect(last).toBe(429)
    expect(Number(retry)).toBeGreaterThan(0)
  })
})

describe('refresh token', () => {
  const refresh = (cookie?: string, headers: Record<string, string> = ORIGIN) => {
    const r = http().post('/api/v1/auth/refresh').set('X-Forwarded-For', freshIp()).set(headers)
    return cookie ? r.set('Cookie', `${COOKIE}=${cookie}`) : r
  }

  it('rotatsiya: yangi access va yangi cookie', async () => {
    const u = await registerUser(app)
    const r = await refresh(u.refresh)
    expect(r.status).toBe(200)
    expect(r.body.user.id).toBe(u.id)
    const next = refreshCookieOf(r)
    expect(next).toBeTruthy()
    expect(next).not.toBe(u.refresh)
    const { rows } = await db.query('SELECT token_hash FROM refresh_tokens WHERE user_id = $1', [u.id])
    expect(rows.map(x => x.token_hash)).not.toContain(u.refresh)         // bazada faqat xesh
  })
  it('ikki tab bir vaqtda (imtiyoz oynasi) — ikkalasi ham ishlaydi', async () => {
    const u = await registerUser(app)
    const [a, b] = await Promise.all([refresh(u.refresh), refresh(u.refresh)])
    expect([a.status, b.status]).toEqual([200, 200])
  })
  it('oynadan keyin eski token — reuse: butun oila bekor', async () => {
    const u = await registerUser(app)
    const r1 = await refresh(u.refresh)
    const t2 = refreshCookieOf(r1)!
    await db.query("UPDATE refresh_tokens SET used_at = now() - interval '1 minute' WHERE user_id = $1 AND used_at IS NOT NULL", [u.id])
    const reuse = await refresh(u.refresh)
    expect(reuse.status).toBe(401)
    expect(reuse.body.code).toBe('session_reuse')
    const after = await refresh(t2)
    expect(after.status).toBe(401)
    expect(after.body.code).toBe('session_revoked')
  })
  it('cookie’siz yoki noma’lum — 401 va cookie tozalanadi', async () => {
    const r = await refresh(undefined)
    expect(r.status).toBe(401)
    const r2 = await refresh('yoq-token')
    expect(r2.status).toBe(401)
    expect(([] as string[]).concat(r2.headers['set-cookie'] ?? []).join(';')).toMatch(new RegExp(COOKIE + '=;'))
  })
  it('CSRF: boshqa saytdan — 403, ruxsatli origin’dan — o‘tadi', async () => {
    const u = await registerUser(app)
    const evil = await refresh(u.refresh, { 'Sec-Fetch-Site': 'cross-site', Origin: 'https://evil.example' })
    expect(evil.status).toBe(403)
    const trusted = await refresh(u.refresh, { 'Sec-Fetch-Site': 'same-site', Origin: 'https://app.qollanma.test' })
    expect(trusted.status).toBe(200)
  })
})

describe('chiqish va hisob', () => {
  it('logout — refresh oilasi bekor', async () => {
    const u = await registerUser(app)
    const out = await http().post('/api/v1/auth/logout').set(ORIGIN).set('Cookie', `${COOKIE}=${u.refresh}`)
    expect(out.status).toBe(204)
    const r = await http().post('/api/v1/auth/refresh').set(ORIGIN).set('Cookie', `${COOKIE}=${u.refresh}`)
    expect(r.status).toBe(401)
  })
  it('logout-all — eski access token ham ishlamaydi', async () => {
    const u = await registerUser(app)
    expect((await api(app, u).post('/api/v1/auth/logout-all').set(ORIGIN)).status).toBe(204)
    const me = await api(app, u).get('/api/v1/me')
    expect(me.status).toBe(401)
  })
  it('parolni almashtirish — eski parol ishlamaydi, yangi sessiya beriladi', async () => {
    const u = await registerUser(app)
    const NEW = 'yangi parol uchun uzun ibora 2026'
    const wrong = await api(app, u).post('/api/v1/auth/password').set(ORIGIN).send({ currentPassword: 'xato xato xato xato', newPassword: NEW })
    expect(wrong.status).toBe(401)
    const ok = await api(app, u).post('/api/v1/auth/password').set(ORIGIN).send({ currentPassword: PASSWORD, newPassword: NEW })
    expect(ok.status).toBe(200)
    expect((await api(app, u).get('/api/v1/me')).status).toBe(401)              // eski token
    const login = await http().post('/api/v1/auth/login').set('X-Forwarded-For', freshIp()).send({ email: u.email, password: PASSWORD })
    expect(login.status).toBe(401)
  })
  it('profil: ism va reytingda ko‘rinish', async () => {
    const u = await registerUser(app)
    const r = await api(app, u).patch('/api/v1/me').set(ORIGIN).send({ displayName: 'Yangi Ism', showInLeaderboard: false })
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ displayName: 'Yangi Ism', showInLeaderboard: false })
    expect((await api(app, u).patch('/api/v1/me').set(ORIGIN).send({ email: 'boshqa@x.uz' })).status).toBe(400)
  })
  it('hisobni o‘chirish — parol bilan, barcha ma’lumot ketadi', async () => {
    const u = await registerUser(app)
    await api(app, u).post('/api/v1/progress/sync').set(ORIGIN).send({ v: 1, ex: { '2.1': { s: 'done', xp: 10 } } })
    expect((await api(app, u).delete('/api/v1/me').set(ORIGIN).send({ password: 'xato xato xato xato' })).status).toBe(401)
    expect((await api(app, u).delete('/api/v1/me').set(ORIGIN).send({ password: PASSWORD })).status).toBe(204)
    const { rows } = await db.query('SELECT (SELECT count(*) FROM users WHERE id = $1) AS u, (SELECT count(*) FROM exercise_progress WHERE user_id = $1) AS e', [u.id])
    expect(rows[0]).toEqual({ u: '0', e: '0' })
  })
})
