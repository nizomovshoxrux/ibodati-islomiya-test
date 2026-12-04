import { z } from 'zod'

const ts = z.number().finite()
const limited = <T extends z.ZodType>(value: T, max: number, what: string) =>
  z.record(z.string().max(48), value).refine(r => Object.keys(r).length <= max, `${what}: ko‘pi bilan ${max} ta`)

export const ExRecSchema = z.object({
  s: z.enum(['done', 'review']).optional(),
  xp: z.number().int().min(0).max(1000).optional(),
  at: ts.optional(),
  q: z.number().min(0).max(1).optional(),
  auto: z.boolean().optional(),
  rev: z.boolean().optional(),
})

export const SnapshotSchema = z.object({
  v: z.literal(1).default(1),
  ex: limited(ExRecSchema, 3000, 'ex').default({}),
  read: limited(ts, 500, 'read').default({}),
  days: limited(z.number().int().min(0).max(100_000), 4000, 'days').default({}),
  runs: z.number().int().min(0).max(1e9).default(0),
  ach: limited(ts, 200, 'ach').default({}),
})
export type SnapshotInput = z.infer<typeof SnapshotSchema>
