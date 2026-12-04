import { randomUUID } from 'node:crypto'
import { Module } from '@nestjs/common'
import { APP_FILTER, APP_GUARD } from '@nestjs/core'
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler'
import { LoggerModule } from 'nestjs-pino'
import { AuthModule } from './auth/auth.module.js'
import { ProblemFilter } from './common/problem.filter.js'
import { ConfigModule } from './config/config.module.js'
import { ENV, Env } from './config/env.js'
import { DbModule } from './db/db.module.js'
import { DraftsModule } from './drafts/drafts.controller.js'
import { HealthModule } from './health/health.controller.js'
import { LeaderboardModule } from './leaderboard/leaderboard.controller.js'
import { ProgressModule } from './progress/progress.module.js'

@Module({
  imports: [
    ConfigModule,
    LoggerModule.forRootAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({
        pinoHttp: {
          level: env.LOG_LEVEL,
          genReqId: (req, res) => {
            const incoming = req.headers['x-request-id']
            const id = typeof incoming === 'string' && /^[\w-]{8,64}$/.test(incoming) ? incoming : randomUUID()
            res.setHeader('X-Request-Id', id)
            return id
          },
          redact: { paths: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]', '*.password', '*.currentPassword', '*.newPassword'], censor: '[REDACTED]' },
          autoLogging: { ignore: req => req.url?.startsWith('/api/health') ?? false },
          customProps: req => ({ userId: (req as { user?: { id: string } }).user?.id }),
          serializers: {
            req: (req: { id: string; method: string; url: string }) => ({ id: req.id, method: req.method, url: req.url }),
            res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
          },
        },
      }),
    }),
    ThrottlerModule.forRoot({ throttlers: [{ name: 'default', ttl: 60_000, limit: 300 }] }),
    DbModule,
    AuthModule,
    ProgressModule,
    DraftsModule,
    LeaderboardModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_FILTER, useClass: ProblemFilter },
  ],
})
export class AppModule {}
