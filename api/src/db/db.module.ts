import { Global, Inject, Module, OnApplicationShutdown } from '@nestjs/common'
import { drizzle, NodePgDatabase } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import { ENV, Env } from '../config/env.js'
import * as schema from './schema.js'

export const DB_POOL = Symbol('DB_POOL')
export const DB = Symbol('DB')
export type Db = NodePgDatabase<typeof schema>

@Global()
@Module({
  providers: [
    {
      provide: DB_POOL,
      inject: [ENV],
      useFactory: (env: Env) => new pg.Pool({ connectionString: env.DATABASE_URL, max: env.DATABASE_POOL_MAX, statement_timeout: 10_000 }),
    },
    { provide: DB, inject: [DB_POOL], useFactory: (pool: pg.Pool) => drizzle(pool, { schema }) },
  ],
  exports: [DB, DB_POOL],
})
export class DbModule implements OnApplicationShutdown {
  constructor(@Inject(DB_POOL) private readonly pool: pg.Pool) {}
  async onApplicationShutdown() {
    await this.pool.end()
  }
}
