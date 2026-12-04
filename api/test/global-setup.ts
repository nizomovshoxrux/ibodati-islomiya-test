import pg from 'pg'
import { runMigrations } from '../src/db/migrate.js'

/** Test bazasini toza holatga keltiradi va migratsiyalarni qo‘llaydi (CI’da — Postgres service konteyneri). */
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL ?? 'postgres://qollanma:qollanma@127.0.0.1:5432/qollanma_test'
  const client = new pg.Client({ connectionString: url })
  await client.connect()
  await client.query('DROP SCHEMA IF EXISTS public CASCADE; DROP SCHEMA IF EXISTS drizzle CASCADE; CREATE SCHEMA public;')
  await client.end()
  await runMigrations(url)
}
