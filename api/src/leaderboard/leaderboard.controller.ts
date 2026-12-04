import { Controller, Get, Inject, Injectable, Module, Query } from '@nestjs/common'
import { sql } from 'drizzle-orm'
import { z } from 'zod'
import { AuthUser, CurrentUser, Public } from '../common/decorators.js'
import { DB, Db } from '../db/db.module.js'
import { READ_XP } from '../progress/snapshot.js'

const QuerySchema = z.object({
  period: z.enum(['week', 'all']).default('week'),
  limit: z.coerce.number().int().min(1).max(50).default(20),
})
type LeaderboardQuery = z.infer<typeof QuerySchema>

type Row = { id: string; name: string; xp: number; solved: number; rank: number }

@Injectable()
export class LeaderboardService {
  constructor(@Inject(DB) private readonly db: Db) {}

  /** Haftalik — so‘nggi 7 kundagi XP; umumiy — mashqlar XP’i + o‘qilgan boblar. Faqat ko‘rinishga rozi bo‘lganlar. */
  private scores(period: 'week' | 'all') {
    const xp = period === 'week'
      ? sql`COALESCE((SELECT sum(d.xp) FROM activity_days d WHERE d.user_id = u.id AND d.day >= current_date - 6), 0)`
      : sql`COALESCE((SELECT sum(e.xp) FROM exercise_progress e WHERE e.user_id = u.id), 0) + ${READ_XP} * (SELECT count(*) FROM chapter_reads r WHERE r.user_id = u.id)`
    return sql`SELECT u.id, u.display_name AS name, u.show_in_leaderboard AS visible, (${xp})::int AS xp,
      (SELECT count(*) FROM exercise_progress e WHERE e.user_id = u.id AND e.status = 'done')::int AS solved FROM users u`
  }

  async get({ period, limit }: LeaderboardQuery, me?: AuthUser) {
    const base = this.scores(period)
    const top = await this.db.execute<Row>(sql`WITH s AS (${base}) SELECT id, name, xp, solved, rank() OVER (ORDER BY xp DESC)::int AS rank
      FROM s WHERE visible AND xp > 0 ORDER BY xp DESC, name ASC LIMIT ${limit}`)
    let mine: { rank: number | null; xp: number; solved: number } | null = null
    if (me) {
      const r = await this.db.execute<{ xp: number; solved: number; visible: boolean; ahead: number }>(sql`WITH s AS (${base})
        SELECT m.xp, m.solved, m.visible, (SELECT count(*) FROM s WHERE s.visible AND s.xp > m.xp)::int AS ahead FROM s m WHERE m.id = ${me.id}`)
      const row = r.rows[0]
      if (row) mine = { rank: row.visible && row.xp > 0 ? row.ahead + 1 : null, xp: row.xp, solved: row.solved }
    }
    return {
      period,
      top: top.rows.map(r => ({ rank: r.rank, name: r.name, xp: r.xp, solved: r.solved, isMe: r.id === me?.id })),
      me: mine,
    }
  }
}

@Controller('leaderboard')
export class LeaderboardController {
  constructor(private readonly leaderboard: LeaderboardService) {}

  @Public()
  @Get()
  get(@Query({ schema: QuerySchema }) q: LeaderboardQuery, @CurrentUser() user?: AuthUser) {
    return this.leaderboard.get(q, user)
  }
}

@Module({ controllers: [LeaderboardController], providers: [LeaderboardService] })
export class LeaderboardModule {}
