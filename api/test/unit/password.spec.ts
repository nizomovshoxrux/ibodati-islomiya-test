import { describe, expect, it } from 'vitest'
import { passwordProblems, PasswordService } from '../../src/auth/password.service.js'

describe('passwordProblems (NIST SP 800-63B-4)', () => {
  it('15 belgidan qisqa — rad', () => {
    expect(passwordProblems('Qisqa1!')).toHaveLength(1)
  })
  it('uzun ibora — tarkib qoidalarisiz o‘tadi', () => {
    expect(passwordProblems('qovun anor uzum shaftoli')).toEqual([])
  })
  it('oddiy, bir xil belgilar, e-pochta nomi', () => {
    expect(passwordProblems('passwordpassword').length).toBeGreaterThan(0)
    expect(passwordProblems('aaaaaaaaaaaaaaaaaa').length).toBeGreaterThan(0)
    expect(passwordProblems('alisher-2026-yozgi-tatil', { email: 'alisher@example.uz' })).toContain('Parolda e-pochta nomi bo‘lmasin')
  })
  it('Unicode belgilar code point bo‘yicha sanaladi', () => {
    expect(passwordProblems('🍉🍉🍉🍉🍉🍉🍉🍉🍉🍉🍉🍉🍉🍉🍇')).toEqual([])
  })
})

describe('PasswordService', () => {
  const svc = new PasswordService()
  it('Argon2id xesh, tekshiruv va NFC', async () => {
    await svc.onModuleInit()
    const h = await svc.hash('Ōzbekiston bayrog‘i ko‘k')
    expect(h.startsWith('$argon2id$v=19$m=19456,t=2,p=1$')).toBe(true)
    expect(await svc.verify(h, 'Ōzbekiston bayrog‘i ko‘k')).toBe(true)
    expect(await svc.verify(h, 'boshqa parol boshqa parol')).toBe(false)
    expect(await svc.verify(null, 'har qanday')).toBe(false)
    expect(await svc.verify('buzilgan', 'har qanday')).toBe(false)
    expect(svc.needsRehash(h)).toBe(false)
    expect(svc.needsRehash('$argon2id$v=19$m=4096,t=1,p=1$abc$def')).toBe(true)
    expect(svc.needsRehash('$2b$10$bcrypt')).toBe(true)
  })
})
