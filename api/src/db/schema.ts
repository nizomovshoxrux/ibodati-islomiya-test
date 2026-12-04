import { sql } from 'drizzle-orm'
import { bigint, boolean, date, index, integer, pgTable, primaryKey, real, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' })

export const users = pgTable('users', {
  id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
  email: text('email').notNull(),
  displayName: text('display_name').notNull(),
  passwordHash: text('password_hash').notNull(),
  tokenVersion: integer('token_version').notNull().default(0),
  showInLeaderboard: boolean('show_in_leaderboard').notNull().default(true),
  createdAt: ts('created_at').notNull().defaultNow(),
  lastLoginAt: ts('last_login_at'),
}, t => [uniqueIndex('users_email_lower_uq').on(sql`lower(${t.email})`)])

export const refreshTokens = pgTable('refresh_tokens', {
  tokenHash: text('token_hash').primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  familyId: uuid('family_id').notNull(),
  createdAt: ts('created_at').notNull().defaultNow(),
  expiresAt: ts('expires_at').notNull(),
  usedAt: ts('used_at'),
  revokedAt: ts('revoked_at'),
  userAgent: text('user_agent'),
}, t => [index('refresh_tokens_user_idx').on(t.userId), index('refresh_tokens_family_idx').on(t.familyId)])

export const exerciseProgress = pgTable('exercise_progress', {
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  exerciseId: text('exercise_id').notNull(),
  status: text('status', { enum: ['done', 'review'] }),
  xp: integer('xp').notNull().default(0),
  quality: real('quality'),
  auto: boolean('auto').notNull().default(false),
  revealed: boolean('revealed').notNull().default(false),
  at: ts('at'),
  updatedAt: ts('updated_at').notNull().defaultNow(),
}, t => [primaryKey({ columns: [t.userId, t.exerciseId] })])

export const chapterReads = pgTable('chapter_reads', {
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  chapterKey: text('chapter_key').notNull(),
  readAt: ts('read_at').notNull(),
}, t => [primaryKey({ columns: [t.userId, t.chapterKey] })])

export const activityDays = pgTable('activity_days', {
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  day: date('day', { mode: 'string' }).notNull(),
  xp: integer('xp').notNull().default(0),
}, t => [primaryKey({ columns: [t.userId, t.day] }), index('activity_days_day_idx').on(t.day)])

export const achievements = pgTable('achievements', {
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  key: text('key').notNull(),
  unlockedAt: ts('unlocked_at').notNull(),
}, t => [primaryKey({ columns: [t.userId, t.key] })])

export const userStats = pgTable('user_stats', {
  userId: uuid('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
  runs: bigint('runs', { mode: 'number' }).notNull().default(0),
})

export const drafts = pgTable('drafts', {
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  key: text('key').notNull(),
  code: text('code').notNull(),
  updatedAt: ts('updated_at').notNull().defaultNow(),
}, t => [primaryKey({ columns: [t.userId, t.key] })])

export type User = typeof users.$inferSelect
