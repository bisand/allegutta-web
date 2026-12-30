import assert from 'node:assert/strict'
import { test } from 'node:test'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { users } from '../server/lib/schema.ts'

const user = { id: 'a', kindeId: 'k', email: 'a@example.com' }

test('new rows get numeric dates and old text dates are read as UTC', () => {
  const sqlite = new Database(':memory:')
  const db = drizzle(sqlite)
  migrate(db, { migrationsFolder: 'drizzle' })

  const created = db.insert(users).values({ ...user, updatedAt: new Date(5) }).returning().get()
  assert.ok(Math.abs(created.createdAt.getTime() - Date.now()) < 5000)
  assert.deepEqual(sqlite.prepare('SELECT typeof(createdAt) c, updatedAt u FROM users').get(), { c: 'integer', u: 5 })

  sqlite.exec(`UPDATE users SET createdAt = '2025-09-17 19:38:00', updatedAt = '2025-09-17T19:38:00.000Z'`)
  const old = db.select().from(users).get()
  assert.equal(old?.createdAt.toISOString(), '2025-09-17T19:38:00.000Z')
  assert.equal(old?.updatedAt.toISOString(), '2025-09-17T19:38:00.000Z')
})

test('the first migration keeps tables and rows that already exist', () => {
  const sqlite = new Database(':memory:')
  sqlite.exec(`CREATE TABLE users (id TEXT NOT NULL PRIMARY KEY, kindeId TEXT NOT NULL, email TEXT NOT NULL, extra TEXT);
    INSERT INTO users VALUES ('a', 'k', 'a@example.com', 'kept')`)
  migrate(drizzle(sqlite), { migrationsFolder: 'drizzle' })
  assert.deepEqual(sqlite.prepare('SELECT * FROM users').all(), [{ ...user, extra: 'kept' }])
})
