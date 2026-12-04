import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { Inject, Injectable, Logger, UnauthorizedException } from '@nestjs/common'
import { and, eq, isNull, lt, or } from 'drizzle-orm'
import { ENV, Env } from '../config/env.js'
import { DB, Db } from '../db/db.module.js'
import { refreshTokens } from '../db/schema.js'

/** Ikki tab bir vaqtda yangilasa — qisqa oynada eski token “qayta ishlatish” hisoblanmaydi. */
export const REUSE_GRACE_MS = 15_000

export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex')

@Injectable()
export class RefreshTokensService {
  private readonly logger = new Logger('RefreshTokens')
  private readonly ttlMs: number

  constructor(@Inject(DB) private readonly db: Db, @Inject(ENV) env: Env) {
    this.ttlMs = env.REFRESH_TOKEN_TTL_DAYS * 24 * 3600 * 1000
  }

  get maxAgeMs() { return this.ttlMs }

  async issue(userId: string, userAgent?: string, familyId: string = randomUUID(), tx: Db = this.db) {
    const raw = randomBytes(32).toString('base64url')
    await tx.insert(refreshTokens).values({
      tokenHash: sha256(raw), userId, familyId,
      expiresAt: new Date(Date.now() + this.ttlMs),
      userAgent: userAgent?.slice(0, 200) ?? null,
    })
    return raw
  }

  /** Rotatsiya: eski token “ishlatilgan”, yangisi shu oilada. Qayta ishlatish — butun oila bekor. */
  async rotate(raw: string | undefined, userAgent?: string): Promise<{ userId: string; token: string }> {
    if (!raw || raw.length > 100) throw this.unauthorized('missing')
    const hash = sha256(raw)
    const result = await this.db.transaction(async tx => {
      const [rec] = await tx.select().from(refreshTokens).where(eq(refreshTokens.tokenHash, hash)).for('update')
      if (!rec) return { error: 'unknown' } as const
      if (rec.revokedAt) return { error: 'revoked' } as const
      if (rec.expiresAt.getTime() <= Date.now()) return { error: 'expired' } as const
      if (rec.usedAt) {
        if (Date.now() - rec.usedAt.getTime() <= REUSE_GRACE_MS) {
          // parallel so‘rov (ikki tab): oilani yopmasdan yangi token beramiz
          return { userId: rec.userId, token: await this.issue(rec.userId, userAgent, rec.familyId, tx) }
        }
        // qayta ishlatish: oila bekor qilinadi va bu o‘zgarish COMMIT bo‘lishi kerak — xatoni tranzaksiyadan keyin tashlaymiz
        await tx.update(refreshTokens).set({ revokedAt: new Date() })
          .where(and(eq(refreshTokens.familyId, rec.familyId), isNull(refreshTokens.revokedAt)))
        this.logger.warn({ userId: rec.userId, familyId: rec.familyId }, 'Refresh token qayta ishlatildi — sessiya oilasi bekor qilindi')
        return { error: 'reuse' } as const
      }
      await tx.update(refreshTokens).set({ usedAt: new Date() }).where(eq(refreshTokens.tokenHash, hash))
      return { userId: rec.userId, token: await this.issue(rec.userId, userAgent, rec.familyId, tx) }
    })
    if ('error' in result) throw this.unauthorized(String(result.error))
    return result
  }

  async revokeFamilyOf(raw: string | undefined) {
    if (!raw) return
    const [rec] = await this.db.select({ familyId: refreshTokens.familyId }).from(refreshTokens).where(eq(refreshTokens.tokenHash, sha256(raw)))
    if (rec) await this.db.update(refreshTokens).set({ revokedAt: new Date() }).where(and(eq(refreshTokens.familyId, rec.familyId), isNull(refreshTokens.revokedAt)))
  }

  async revokeAllForUser(userId: string, tx: Db = this.db) {
    await tx.update(refreshTokens).set({ revokedAt: new Date() }).where(and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)))
  }

  /** Muddati o‘tgan yoki bekor qilinganlarni tozalash (cron/fon vazifasi uchun). */
  async purgeOld(olderThanDays = 7) {
    const cutoff = new Date(Date.now() - olderThanDays * 864e5)
    await this.db.delete(refreshTokens).where(or(lt(refreshTokens.expiresAt, cutoff), lt(refreshTokens.revokedAt, cutoff)))
  }

  private unauthorized(code: string) {
    return new UnauthorizedException({ message: 'Sessiya yaroqsiz yoki muddati tugagan. Qaytadan kiring.', code: 'session_' + code })
  }
}
