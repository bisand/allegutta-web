import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { mock, test } from 'node:test'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'

registerHooks({
  resolve: (specifier, context, next) => next(/^\.{1,2}\/(.*\/)?[^./]+$/.test(specifier) && !context.parentURL?.includes('node_modules') ? `${specifier}.ts` : specifier, context)
})
process.env.NUXT_DATABASE_URL = ':memory:'
mock.method(console, 'log', () => {})
mock.method(console, 'error', () => {})

const { default: db } = await import('../server/lib/db.ts')
const { MarketDataWorkerV2, isNightInOslo } = await import('../server/lib/marketDataWorkerV2.ts')
migrate(db, { migrationsFolder: 'drizzle' })

test('the night lasts until nine in Oslo, summer and winter', () => {
  const night = (time: string) => isNightInOslo(new Date(time))
  assert.deepEqual(['2025-01-06T22:59:00Z', '2025-01-06T23:00:00Z', '2025-01-07T07:59:00Z', '2025-01-07T08:00:00Z'].map(night), [false, true, true, false])
  assert.deepEqual(['2025-07-07T21:59:00Z', '2025-07-07T22:00:00Z', '2025-07-08T06:59:00Z', '2025-07-08T07:00:00Z'].map(night), [false, true, true, false])
})

test('the status tells when prices stop coming', async () => {
  mock.timers.enable({ apis: ['Date'], now: new Date('2025-01-07T12:00:00Z') })
  const noConnection = async () => { throw new Error('no connection') }
  const fetch = mock.method(globalThis, 'fetch', noConnection)
  const worker = new MarketDataWorkerV2()
  assert.equal(worker.getStatus().status, 'stopped')

  worker.startPeriodicUpdates(60)
  await worker.updateAllMarketData()
  assert.equal(worker.getStatus().status, 'failing')
  assert.equal(worker.getStatus().updatedAt, undefined)

  fetch.mock.mockImplementation(async (url: string | URL | Request) => String(url).includes('/quote?')
    ? Response.json({ quoteResponse: { result: [{ symbol: 'OSEBX.OL', regularMarketPrice: 1500 }], error: null } })
    : new Response('crumb', { status: String(url).includes('/chart/') ? 404 : 200 }))
  await worker.updateAllMarketData()
  assert.deepEqual(worker.getStatus(), { status: 'active', updatedAt: new Date(), failingSince: undefined })

  // No prices are expected at night, so that is not a fault
  fetch.mock.mockImplementation(noConnection)
  mock.timers.setTime(Date.parse('2025-01-08T03:00:00Z'))
  await worker.updateAllMarketData()
  assert.equal(worker.getStatus().status, 'active')

  worker.stopPeriodicUpdates()
  assert.equal(worker.getStatus().status, 'stopped')
})
