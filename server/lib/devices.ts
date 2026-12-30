import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto'
import { and, count, desc, eq, gt, isNull, lte } from 'drizzle-orm'
import type { BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import { devices } from './schema.ts'

type Db = BetterSQLite3Database

export const DEVICE_COOKIE = 'device'
export const REMEMBER_SECONDS = 90 * 24 * 60 * 60

const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ' // no vowels or lookalikes: nothing to misread, no words
const inFuture = (seconds: number) => new Date(Date.now() + seconds * 1000)
const hash = (token: string) => createHash('sha256').update(token).digest('hex')
const waiting = () => and(isNull(devices.userId), gt(devices.expiresAt, new Date()))

/** Returns null when too many devices are waiting. */
export function startDevice(db: Db, name: string) {
  db.delete(devices).where(lte(devices.expiresAt, new Date())).run()
  // shortcut: one limit for everyone, so a flood blocks new device logins for up to 10 minutes; limit per address if that happens
  if (db.select({ n: count() }).from(devices).where(waiting()).get()!.n >= 200) return null

  const token = randomBytes(32).toString('base64url')
  const code = Array.from({ length: 8 }, () => LETTERS[randomInt(LETTERS.length)]).join('')
  const expiresAt = inFuture(10 * 60)
  db.insert(devices).values({ id: randomUUID(), tokenHash: hash(token), code, name, expiresAt }).run()
  return { token, code, expiresAt }
}

export const findDevice = (db: Db, token: string) =>
  db.select().from(devices).where(and(eq(devices.tokenHash, hash(token)), gt(devices.expiresAt, new Date()))).get()

export const findWaitingDevice = (db: Db, code: string) =>
  db.select().from(devices).where(and(eq(devices.code, code.toUpperCase().replace(/[^A-Z]/g, '')), waiting())).get()

export function approveDevice(db: Db, id: string, approval: { userId: string, canEdit: boolean, remember: boolean }) {
  return db.update(devices)
    .set({ ...approval, code: null, expiresAt: inFuture(approval.remember ? REMEMBER_SECONDS : 60 * 60) })
    .where(and(eq(devices.id, id), waiting()))
    .run().changes === 1
}

export const listDevices = (db: Db, userId: string) =>
  db.select({ id: devices.id, name: devices.name, canEdit: devices.canEdit, createdAt: devices.createdAt, expiresAt: devices.expiresAt })
    .from(devices)
    .where(and(eq(devices.userId, userId), gt(devices.expiresAt, new Date())))
    .orderBy(desc(devices.createdAt))
    .all()

export function deviceName(userAgent = '') {
  const pick = (names: [RegExp, string][]) => names.find(([pattern]) => pattern.test(userAgent))?.[1]
  const system = pick([[/Tesla/, 'Tesla'], [/iPhone/, 'iPhone'], [/iPad/, 'iPad'], [/Android/, 'Android'], [/CrOS/, 'ChromeOS'], [/Windows/, 'Windows'], [/Macintosh/, 'Mac'], [/Linux/, 'Linux']])
  const browser = pick([[/Edg/, 'Edge'], [/OPR/, 'Opera'], [/Vivaldi/, 'Vivaldi'], [/Firefox|FxiOS/, 'Firefox'], [/Chrome|CriOS/, 'Chrome'], [/Safari/, 'Safari']])
  return [browser, system].filter(Boolean).join(', ') || '?'
}
