import assert from 'node:assert/strict'
import { beforeEach, mock, test } from 'node:test'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { approveDevice, deviceName, findDevice, findWaitingDevice, listDevices, startDevice } from '../server/lib/devices.ts'
import { devices, users } from '../server/lib/schema.ts'

let db: ReturnType<typeof drizzle>
beforeEach(() => {
  db = drizzle(new Database(':memory:'))
  migrate(db, { migrationsFolder: 'drizzle' })
  db.insert(users).values({ id: 'me', kindeId: 'k', email: 'a@example.com', updatedAt: new Date() }).run()
})
const approval = { userId: 'me', canEdit: false, remember: false }

test('a device is logged in only after its code is approved, and a code works once', () => {
  const { token, code } = startDevice(db, 'Chrome')!
  assert.equal(findDevice(db, token)?.userId, null)

  const waiting = findWaitingDevice(db, ` ${code.slice(0, 4).toLowerCase()}-${code.slice(4)} `)!
  assert.equal(approveDevice(db, waiting.id, approval), true)
  assert.equal(findDevice(db, token)?.userId, 'me')
  assert.equal(findDevice(db, token)?.canEdit, false)

  assert.equal(findWaitingDevice(db, code), undefined)
  assert.equal(approveDevice(db, waiting.id, { ...approval, userId: 'other', canEdit: true }), false)
  assert.equal(findDevice(db, 'wrong'), undefined)
  assert.equal(findWaitingDevice(db, ''), undefined)
})

test('the token itself is not stored', () => {
  const { token } = startDevice(db, 'Chrome')!
  assert.ok(!JSON.stringify(db.select().from(devices).all()).includes(token))
})

test('codes last 10 minutes, short logins 1 hour and remembered ones 90 days', (t) => {
  t.after(() => mock.timers.reset())
  mock.timers.enable({ apis: ['Date'], now: Date.now() })
  const [late, short, long] = [1, 2, 3].map(() => startDevice(db, 'Chrome')!)
  approveDevice(db, findWaitingDevice(db, short!.code)!.id, approval)
  approveDevice(db, findWaitingDevice(db, long!.code)!.id, { ...approval, remember: true })

  mock.timers.tick(10 * 60_000)
  assert.equal(findWaitingDevice(db, late!.code), undefined)
  assert.equal(listDevices(db, 'me').length, 2)
  mock.timers.tick(50 * 60_000)
  assert.equal(findDevice(db, short!.token), undefined)
  assert.equal(findDevice(db, long!.token)?.userId, 'me')
  mock.timers.tick(90 * 24 * 60 * 60_000)
  assert.equal(findDevice(db, long!.token), undefined)
})

test('no more than 200 devices can wait', () => {
  for (let i = 0; i < 200; i++) assert.ok(startDevice(db, 'Chrome'))
  assert.equal(startDevice(db, 'Chrome'), null)
})

test('devices get a readable name', () => {
  assert.equal(deviceName('Mozilla/5.0 (X11; GNU/Linux) AppleWebKit/537.36 (KHTML, like Gecko) Chromium/120.0 Chrome/120.0 Safari/537.36 Tesla/2024.8'), 'Chrome, Tesla')
  assert.equal(deviceName('Mozilla/5.0 (Windows NT 10.0) Chrome/120.0 Safari/537.36 Edg/120.0'), 'Edge, Windows')
  assert.equal(deviceName(undefined), '?')
})
