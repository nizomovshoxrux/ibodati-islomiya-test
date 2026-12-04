import { Injectable, OnModuleInit } from '@nestjs/common'
import { Algorithm, hash, verify } from '@node-rs/argon2'

/** OWASP Password Storage Cheat Sheet: Argon2id, m=19 MiB, t=2, p=1. */
export const ARGON2_OPTIONS = { algorithm: Algorithm.Argon2id, memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const

const COMMON = new Set([
  'parolparolparol', 'passwordpassword', '123456789012345', 'qwertyuiopasdfg', 'qollanmaqollanma',
  'iloveyouiloveyou', 'adminadminadmin', 'abcdefghijklmno', 'aaaaaaaaaaaaaaa', 'password1234567',
])

/** NIST SP 800-63B-4: uzunlik va qora ro‘yxat; tarkib qoidalari yo‘q. */
export function passwordProblems(password: string, ctx: { email?: string; displayName?: string } = {}): string[] {
  const p = password.normalize('NFC')
  const problems: string[] = []
  const len = [...p].length
  if (len < 15) problems.push('Parol kamida 15 belgidan iborat bo‘lsin (masalan, 3–4 so‘zdan iborat ibora)')
  if (len > 128) problems.push('Parol 128 belgidan oshmasin')
  const lower = p.toLowerCase()
  if (COMMON.has(lower) || /^(.)\1+$/.test(p)) problems.push('Bu parol juda oddiy — boshqasini tanlang')
  const local = ctx.email?.split('@')[0]?.toLowerCase()
  if (local && local.length >= 4 && lower.includes(local)) problems.push('Parolda e-pochta nomi bo‘lmasin')
  if (lower.includes('qollanma') && len < 20) problems.push('Parolda servis nomi bo‘lmasin')
  return problems
}

@Injectable()
export class PasswordService implements OnModuleInit {
  private dummyHash = ''

  async onModuleInit() {
    // Yo‘q foydalanuvchi uchun ham verify — javob vaqti bir xil bo‘lsin (user enumeration’ga qarshi)
    this.dummyHash = await hash('dummy-password-for-timing-equalization', ARGON2_OPTIONS)
  }

  hash(password: string) {
    return hash(password.normalize('NFC'), ARGON2_OPTIONS)
  }

  async verify(passwordHash: string | null | undefined, password: string) {
    try {
      return await verify(passwordHash ?? this.dummyHash, password.normalize('NFC'))
    } catch {
      return false
    }
  }

  /** Sozlamalar oshirilgan bo‘lsa, eski xeshni login paytida yangilash kerak. */
  needsRehash(passwordHash: string) {
    const m = /\$m=(\d+),t=(\d+),p=(\d+)\$/.exec(passwordHash)
    if (!passwordHash.startsWith('$argon2id$') || !m) return true
    return Number(m[1]) < ARGON2_OPTIONS.memoryCost || Number(m[2]) < ARGON2_OPTIONS.timeCost
  }
}
