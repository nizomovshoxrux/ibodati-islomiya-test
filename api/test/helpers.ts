import 'reflect-metadata'
import { randomUUID } from 'node:crypto'
import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import request from 'supertest'
import { AppModule } from '../src/app.module.js'
import { configureApp } from '../src/app.setup.js'

export const COOKIE = '__Secure-qollanma_rt'
export const PASSWORD = 'qovun anor uzum shaftoli'

export async function createTestApp(): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile()
  const app = moduleRef.createNestApplication({ bodyParser: false, bufferLogs: true })
  configureApp(app)
  await app.init()
  return app
}

let ipSeq = 10
/** Har test foydalanuvchisi o‘z “IP”sidan — rate limit testlarga xalal bermasin. */
export const freshIp = () => `10.1.${Math.floor(++ipSeq / 250)}.${ipSeq % 250}`

export function refreshCookieOf(res: request.Response): string | undefined {
  const set = ([] as string[]).concat(res.headers['set-cookie'] ?? [])
  const c = set.find(s => s.startsWith(COOKIE + '='))
  const v = c?.split(';')[0].slice(COOKIE.length + 1)
  return v || undefined
}

export interface TestUser { email: string; ip: string; token: string; refresh: string; id: string }

export async function registerUser(app: INestApplication, over: Partial<{ email: string; displayName: string; password: string }> = {}): Promise<TestUser> {
  const ip = freshIp()
  const email = over.email ?? `u-${randomUUID().slice(0, 8)}@example.uz`
  const res = await request(app.getHttpServer()).post('/api/v1/auth/register').set('X-Forwarded-For', ip)
    .send({ email, password: over.password ?? PASSWORD, displayName: over.displayName ?? 'Sinov' })
  if (res.status !== 201) throw new Error('register ' + res.status + ' ' + JSON.stringify(res.body))
  return { email, ip, token: res.body.accessToken, refresh: refreshCookieOf(res)!, id: res.body.user.id }
}

export const api = (app: INestApplication, u?: TestUser) => {
  const agent = request(app.getHttpServer())
  const wrap = (r: request.Test) => (u ? r.set('Authorization', 'Bearer ' + u.token).set('X-Forwarded-For', u.ip) : r)
  return {
    get: (p: string) => wrap(agent.get(p)),
    post: (p: string) => wrap(agent.post(p)),
    put: (p: string) => wrap(agent.put(p)),
    patch: (p: string) => wrap(agent.patch(p)),
    delete: (p: string) => wrap(agent.delete(p)),
  }
}
