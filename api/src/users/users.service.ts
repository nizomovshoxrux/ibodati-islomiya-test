import { ConflictException, Inject, Injectable } from '@nestjs/common'
import { eq, sql } from 'drizzle-orm'
import { DB, Db } from '../db/db.module.js'
import { User, users } from '../db/schema.js'

export const normalizeEmail = (e: string) => e.trim().toLowerCase()

export interface PublicUser { id: string; email: string; displayName: string; showInLeaderboard: boolean; createdAt: string }
export const toPublicUser = (u: User): PublicUser => ({
  id: u.id, email: u.email, displayName: u.displayName, showInLeaderboard: u.showInLeaderboard, createdAt: u.createdAt.toISOString(),
})

@Injectable()
export class UsersService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async findByEmail(email: string) {
    const [u] = await this.db.select().from(users).where(sql`lower(${users.email}) = ${normalizeEmail(email)}`)
    return u ?? null
  }

  async findById(id: string) {
    const [u] = await this.db.select().from(users).where(eq(users.id, id))
    return u ?? null
  }

  async create(data: { email: string; displayName: string; passwordHash: string }) {
    try {
      const [u] = await this.db.insert(users).values({ ...data, email: normalizeEmail(data.email) }).returning()
      return u
    } catch (e) {
      if (isUniqueViolation(e)) throw new ConflictException({ message: 'Bu e-pochta bilan hisob allaqachon bor', code: 'email_taken' })
      throw e
    }
  }

  async update(id: string, patch: Partial<Pick<User, 'displayName' | 'showInLeaderboard' | 'passwordHash' | 'lastLoginAt'>>) {
    const [u] = await this.db.update(users).set(patch).where(eq(users.id, id)).returning()
    return u ?? null
  }

  async bumpTokenVersion(id: string, tx: Db = this.db) {
    await tx.update(users).set({ tokenVersion: sql`${users.tokenVersion} + 1` }).where(eq(users.id, id))
  }

  async delete(id: string) {
    await this.db.delete(users).where(eq(users.id, id))
  }
}

function isUniqueViolation(e: unknown) {
  const err = e as { code?: string; cause?: { code?: string } }
  return err?.code === '23505' || err?.cause?.code === '23505'
}
