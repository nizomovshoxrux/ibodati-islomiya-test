import { Body, Controller, Delete, Get, HttpCode, Inject, Injectable, Module, NotFoundException, Param, Put, UnprocessableEntityException } from '@nestjs/common'
import { Throttle } from '@nestjs/throttler'
import { and, count, desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { CurrentUser } from '../common/decorators.js'
import { DB, Db } from '../db/db.module.js'
import { drafts } from '../db/schema.js'

export const MAX_DRAFTS = 1000
export const MAX_CODE = 64 * 1024
const KeySchema = z.string().regex(/^[A-Za-z0-9:._-]{1,64}$/, 'Kalit formati noto‘g‘ri')
const PutDraftSchema = z.strictObject({ code: z.string().max(MAX_CODE, `Kod ${MAX_CODE / 1024} KB dan oshmasin`) })

/** Mashqqa yozilgan kod qoralamalari — qurilmalar orasida. Kalit faqat joriy foydalanuvchi doirasida. */
@Injectable()
export class DraftsService {
  constructor(@Inject(DB) private readonly db: Db) {}

  list(userId: string) {
    return this.db.select({ key: drafts.key, updatedAt: drafts.updatedAt, size: drafts.code }).from(drafts)
      .where(eq(drafts.userId, userId)).orderBy(desc(drafts.updatedAt))
      .then(rows => rows.map(r => ({ key: r.key, updatedAt: r.updatedAt.toISOString(), size: r.size.length })))
  }

  async get(userId: string, key: string) {
    const [d] = await this.db.select().from(drafts).where(and(eq(drafts.userId, userId), eq(drafts.key, key)))
    if (!d) throw new NotFoundException({ message: 'Qoralama topilmadi', code: 'draft_not_found' })
    return { key: d.key, code: d.code, updatedAt: d.updatedAt.toISOString() }
  }

  async put(userId: string, key: string, code: string) {
    const [exists] = await this.db.select({ key: drafts.key }).from(drafts).where(and(eq(drafts.userId, userId), eq(drafts.key, key)))
    if (!exists) {
      const [{ n }] = await this.db.select({ n: count() }).from(drafts).where(eq(drafts.userId, userId))
      if (n >= MAX_DRAFTS) throw new UnprocessableEntityException({ message: `Ko‘pi bilan ${MAX_DRAFTS} ta qoralama`, code: 'draft_limit' })
    }
    const [d] = await this.db.insert(drafts).values({ userId, key, code, updatedAt: new Date() })
      .onConflictDoUpdate({ target: [drafts.userId, drafts.key], set: { code, updatedAt: new Date() } }).returning()
    return { key: d.key, updatedAt: d.updatedAt.toISOString() }
  }

  async remove(userId: string, key: string) {
    await this.db.delete(drafts).where(and(eq(drafts.userId, userId), eq(drafts.key, key)))
  }
}

@Controller('drafts')
export class DraftsController {
  constructor(private readonly drafts: DraftsService) {}

  @Get()
  list(@CurrentUser('id') userId: string) {
    return this.drafts.list(userId)
  }

  @Get(':key')
  get(@CurrentUser('id') userId: string, @Param('key', { schema: KeySchema }) key: string) {
    return this.drafts.get(userId, key)
  }

  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  @Put(':key')
  put(@CurrentUser('id') userId: string, @Param('key', { schema: KeySchema }) key: string, @Body({ schema: PutDraftSchema }) body: { code: string }) {
    return this.drafts.put(userId, key, body.code)
  }

  @Delete(':key')
  @HttpCode(204)
  async remove(@CurrentUser('id') userId: string, @Param('key', { schema: KeySchema }) key: string) {
    await this.drafts.remove(userId, key)
  }
}

@Module({ controllers: [DraftsController], providers: [DraftsService] })
export class DraftsModule {}
