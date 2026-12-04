import { describe, expect, it } from 'vitest'
import { loadEnv } from '../../src/config/env.js'

const base = { DATABASE_URL: 'postgres://u:p@db:5432/x', JWT_SECRET: 's'.repeat(40) }

describe('loadEnv', () => {
  it('standart qiymatlar', () => {
    const e = loadEnv(base)
    expect(e).toMatchObject({ NODE_ENV: 'development', PORT: 3000, ACCESS_TOKEN_TTL_MIN: 15, COOKIE_SECURE: true, CORS_ORIGINS: [] })
  })
  it('xatolar ro‘yxati, sir qiymati xabarda yo‘q', () => {
    let msg = ''
    try { loadEnv({ DATABASE_URL: 'mysql://x', JWT_SECRET: 'qisqa-maxfiy-qiymat', PORT: 'abc' }) } catch (e) { msg = (e as Error).message }
    expect(msg).toContain('JWT_SECRET')
    expect(msg).toContain('DATABASE_URL')
    expect(msg).toContain('PORT')
    expect(msg).not.toContain('qisqa-maxfiy-qiymat')
  })
  it('production’da COOKIE_SECURE=false — xato', () => {
    expect(() => loadEnv({ ...base, NODE_ENV: 'production', COOKIE_SECURE: 'false' })).toThrow('COOKIE_SECURE')
  })
})
