import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import pg from 'pg'

export const MIGRATIONS_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'drizzle')

/** Migratsiyalarni qo‘llaydi. Bir vaqtda faqat bitta jarayon (advisory lock). */
export async function runMigrations(databaseUrl: string) {
  const pool = new pg.Pool({ connectionString: databaseUrl, max: 1 })
  const client = await pool.connect()
  try {
    await client.query('SELECT pg_advisory_lock(72177)')
    await migrate(drizzle(client), { migrationsFolder: MIGRATIONS_DIR })
    await client.query('SELECT pg_advisory_unlock(72177)')
  } finally {
    client.release()
    await pool.end()
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const url = process.env.DATABASE_URL
  if (!url) { console.error('DATABASE_URL yo‘q'); process.exit(1) }
  runMigrations(url).then(() => { console.log('Migratsiyalar qo‘llandi'); }, e => { console.error(e); process.exit(1) })
}
