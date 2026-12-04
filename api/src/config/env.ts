import { z } from 'zod'

const bool = z.enum(['true', 'false', '1', '0']).transform(v => v === 'true' || v === '1')

export const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
  JWT_SECRET: z.string().min(32, 'kamida 32 belgi'),
  ACCESS_TOKEN_TTL_MIN: z.coerce.number().int().min(1).max(60).default(15),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
  CORS_ORIGINS: z.string().default('').transform(s => s.split(',').map(x => x.trim()).filter(Boolean)),
  COOKIE_SECURE: bool.default(true),
  TRUST_PROXY: z.string().default('loopback'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
})
export type Env = z.infer<typeof EnvSchema>

export const ENV = Symbol('ENV')

/** Muhitni bir marta o‘qib tekshiradi; xatoda sir qiymatlari xabarga tushmaydi. */
export function loadEnv(raw: NodeJS.ProcessEnv = process.env): Env {
  const r = EnvSchema.safeParse(raw)
  if (!r.success) {
    const lines = r.error.issues.map(i => `- ${i.path.join('.')}: ${i.message}`)
    throw new Error('Muhit o‘zgaruvchilari xato:\n' + lines.join('\n'))
  }
  if (r.data.NODE_ENV === 'production' && !r.data.COOKIE_SECURE) {
    throw new Error('Muhit o‘zgaruvchilari xato:\n- COOKIE_SECURE: production’da true bo‘lishi shart')
  }
  return r.data
}
