import { Body, Controller, Delete, Get, HttpCode, Post } from '@nestjs/common'
import { Throttle } from '@nestjs/throttler'
import { CurrentUser } from '../common/decorators.js'
import { SnapshotInput, SnapshotSchema } from './progress.schemas.js'
import { ProgressService } from './progress.service.js'
import type { Snapshot } from './snapshot.js'

@Controller('progress')
export class ProgressController {
  constructor(private readonly progress: ProgressService) {}

  @Get()
  get(@CurrentUser('id') userId: string) {
    return this.progress.load(userId)
  }

  /** Brauzerdagi holatni yuboradi, birlashtirilgan holatni oladi. Idempotent. */
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Post('sync')
  @HttpCode(200)
  sync(@CurrentUser('id') userId: string, @Body({ schema: SnapshotSchema }) body: SnapshotInput) {
    return this.progress.sync(userId, body as Snapshot)
  }

  @Delete()
  @HttpCode(204)
  async reset(@CurrentUser('id') userId: string) {
    await this.progress.reset(userId)
  }
}
