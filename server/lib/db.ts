import Database from 'better-sqlite3'
import { sql } from 'drizzle-orm'
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core'
import { drizzle } from 'drizzle-orm/better-sqlite3'

export * as tables from './schema'

function createClient() {
  const url = process.env.NUXT_DATABASE_URL
  if (!url) throw new Error('NUXT_DATABASE_URL is not set')
  return drizzle(new Database(url.replace(/^file:/, '')))
}

declare global {
  var __db: ReturnType<typeof createClient> | undefined
}

// Keep one connection across hot reloads in development
const db = process.env.NODE_ENV === 'production' ? createClient() : (globalThis.__db ??= createClient())

export default db

/** Like eq(), but null matches null */
export const eqOrNull = (column: SQLiteColumn, value: string | null) => sql`${column} IS ${value}`

export function isUniqueViolation(error: unknown) {
  return error instanceof Database.SqliteError && ['SQLITE_CONSTRAINT_UNIQUE', 'SQLITE_CONSTRAINT_PRIMARYKEY'].includes(error.code)
}
