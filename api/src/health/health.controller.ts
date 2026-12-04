import { Controller, Get, Inject, Module, ServiceUnavailableException, VERSION_NEUTRAL } from '@nestjs/common'
import { SkipThrottle } from '@nestjs/throttler'
import pg from 'pg'
import { Public } from '../common/decorators.js'
import { DB_POOL } from '../db/db.module.js'

/** Liveness — jarayon tirik; readiness — baza javob beradi (orkestrator/healthcheck uchun). */
@Public()
@SkipThrottle()
@Controller({ path: 'health', version: VERSION_NEUTRAL })
export class HealthController {
  constructor(@Inject(DB_POOL) private readonly pool: pg.Pool) {}

  @Get('live')
  live() {
    return { status: 'ok' }
  }

  @Get('ready')
  async ready() {
    try {
      await Promise.race([this.pool.query('SELECT 1'), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 2000))])
      return { status: 'ok', info: { database: { status: 'up' } } }
    } catch {
      throw new ServiceUnavailableException({ message: 'Baza javob bermayapti', code: 'db_down' })
    }
  }
}

@Module({ controllers: [HealthController] })
export class HealthModule {}
