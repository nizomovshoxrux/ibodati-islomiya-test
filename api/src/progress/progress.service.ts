import { Inject, Injectable } from '@nestjs/common'
import { eq, sql } from 'drizzle-orm'
import { DB, Db } from '../db/db.module.js'
import { achievements, activityDays, chapterReads, exerciseProgress, users, userStats } from '../db/schema.js'
import { CATALOG } from './catalog.js'
import { emptySnapshot, ExRec, merge, sameEx, sanitize, Snapshot } from './snapshot.js'

@Injectable()
export class ProgressService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async load(userId: string, tx: Db = this.db): Promise<Snapshot> {
    const s = emptySnapshot()
    const [ex, reads, days, ach, stats] = await Promise.all([
      tx.select().from(exerciseProgress).where(eq(exerciseProgress.userId, userId)),
      tx.select().from(chapterReads).where(eq(chapterReads.userId, userId)),
      tx.select().from(activityDays).where(eq(activityDays.userId, userId)),
      tx.select().from(achievements).where(eq(achievements.userId, userId)),
      tx.select().from(userStats).where(eq(userStats.userId, userId)),
    ])
    for (const r of ex) {
      const rec: ExRec = {}
      if (r.status) rec.s = r.status
      if (r.xp) rec.xp = r.xp
      if (r.at) rec.at = r.at.getTime()
      if (r.quality !== null) rec.q = r.quality
      if (r.auto) rec.auto = true
      if (r.revealed) rec.rev = true
      s.ex[r.exerciseId] = rec
    }
    for (const r of reads) s.read[r.chapterKey] = r.readAt.getTime()
    for (const r of days) s.days[r.day] = r.xp
    for (const r of ach) s.ach[r.key] = r.unlockedAt.getTime()
    s.runs = stats[0]?.runs ?? 0
    return s
  }

  /** Mijoz holatini serverdagi bilan birlashtiradi va natijani qaytaradi (offline-first sinxron). */
  async sync(userId: string, client: Snapshot): Promise<Snapshot> {
    const clean = sanitize(client, CATALOG)
    return this.db.transaction(async tx => {
      await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for('update')   // bitta foydalanuvchi — ketma-ket
      const server = await this.load(userId, tx)
      const merged = merge(server, clean)
      const now = new Date()

      const exRows = Object.entries(merged.ex).filter(([id, r]) => !sameEx(server.ex[id], r)).map(([id, r]) => ({
        userId, exerciseId: id, status: r.s ?? null, xp: r.xp ?? 0, quality: r.q ?? null,
        auto: !!r.auto, revealed: !!r.rev, at: r.at ? new Date(r.at) : null, updatedAt: now,
      }))
      if (exRows.length) {
        await tx.insert(exerciseProgress).values(exRows).onConflictDoUpdate({
          target: [exerciseProgress.userId, exerciseProgress.exerciseId],
          set: {
            status: sql`excluded.status`, xp: sql`excluded.xp`, quality: sql`excluded.quality`, auto: sql`excluded.auto`,
            revealed: sql`excluded.revealed`, at: sql`excluded.at`, updatedAt: sql`excluded.updated_at`,
          },
        })
      }
      const readRows = Object.entries(merged.read).filter(([k, t]) => server.read[k] !== t).map(([k, t]) => ({ userId, chapterKey: k, readAt: new Date(t) }))
      if (readRows.length) {
        await tx.insert(chapterReads).values(readRows).onConflictDoUpdate({ target: [chapterReads.userId, chapterReads.chapterKey], set: { readAt: sql`excluded.read_at` } })
      }
      const dayRows = Object.entries(merged.days).filter(([k, xp]) => server.days[k] !== xp).map(([k, xp]) => ({ userId, day: k, xp }))
      if (dayRows.length) {
        await tx.insert(activityDays).values(dayRows).onConflictDoUpdate({ target: [activityDays.userId, activityDays.day], set: { xp: sql`excluded.xp` } })
      }
      const achRows = Object.entries(merged.ach).filter(([k, t]) => server.ach[k] !== t).map(([k, t]) => ({ userId, key: k, unlockedAt: new Date(t) }))
      if (achRows.length) {
        await tx.insert(achievements).values(achRows).onConflictDoUpdate({ target: [achievements.userId, achievements.key], set: { unlockedAt: sql`excluded.unlocked_at` } })
      }
      if (merged.runs !== server.runs) {
        await tx.insert(userStats).values({ userId, runs: merged.runs }).onConflictDoUpdate({ target: userStats.userId, set: { runs: merged.runs } })
      }
      return merged
    })
  }

  /** Progressni nolga qaytarish (foydalanuvchi so‘rovi bilan). */
  async reset(userId: string) {
    await this.db.transaction(async tx => {
      await tx.delete(exerciseProgress).where(eq(exerciseProgress.userId, userId))
      await tx.delete(chapterReads).where(eq(chapterReads.userId, userId))
      await tx.delete(activityDays).where(eq(activityDays.userId, userId))
      await tx.delete(achievements).where(eq(achievements.userId, userId))
      await tx.delete(userStats).where(eq(userStats.userId, userId))
    })
  }
}
