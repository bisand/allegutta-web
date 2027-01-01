import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { beforeEach, mock, test } from 'node:test'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { parseCSVLine } from '../shared/utils/csv.ts'

// Runs the real endpoint on an empty database. Nuxt normally supplies these functions and finds files without ".ts".
registerHooks({
  resolve: (specifier, context, next) => next(/^\.{1,2}\/(.*\/)?[^./]+$/.test(specifier) && !context.parentURL?.includes('node_modules') ? `${specifier}.ts` : specifier, context)
})
process.env.NUXT_DATABASE_URL = ':memory:'
let token = ''
Object.assign(globalThis, {
  parseCSVLine,
  defineEventHandler: (handler: unknown) => handler,
  getCookie: () => token,
  getRouterParam: (event: { id: string }) => event.id,
  readBody: (event: { csvData: string }) => event,
  createError: (input: { statusMessage: string }) => Object.assign(new Error(input.statusMessage), input)
})
mock.method(console, 'log', () => {})
mock.method(console, 'error', () => {})

const { default: db, tables } = await import('../server/lib/db.ts')
const { approveDevice, startDevice } = await import('../server/lib/devices.ts')
const { default: handler } = await import('../server/api/portfolios/[id]/transactions/import.post.ts')
migrate(db, { migrationsFolder: 'drizzle' })

const headers = ['Id', 'Bokføringsdag', 'Transaksjonstype', 'Verdipapir', 'ISIN', 'Antall', 'Kurs', 'Totale Avgifter', 'Beløp', 'Saldo', 'Transaksjonstekst', 'Verifikationsnummer']
const file = (...rows: Record<string, string | number>[]) =>
  [headers, ...rows.map(row => headers.map(header => row[header] ?? ''))].map(line => line.map(value => `"${value}"`).join('\t')).join('\r\n')
const load = async (csvData: string, id = 'mine') =>
  (await (handler as unknown as (event: object) => Promise<{ data: object }>)({ id, csvData, method: 'POST' })).data

const stored = () => db.select().from(tables.transactions).all()
const cash = () => db.select().from(tables.portfolios).all().find(p => p.id === 'mine')!.cashBalance
const holdings = () => db.select().from(tables.holdings).all().map(h => [h.symbol, h.quantity, h.avgPrice])

beforeEach(() => {
  db.delete(tables.users).run()
  for (const table of [tables.transactions, tables.holdings, tables.portfolios, tables.devices]) db.delete(table).run()
  for (const [user, portfolio] of [['me', 'mine'], ['other', 'theirs']] as const) {
    db.insert(tables.users).values({ id: user, kindeId: user, email: `${user}@example.com`, updatedAt: new Date() }).run()
    db.insert(tables.portfolios).values({ id: portfolio, userId: user, name: portfolio, updatedAt: new Date() }).run()
  }
  token = startDevice(db, 'test')!.token
  approveDevice(db, db.select().from(tables.devices).get()!.id, { userId: 'me', canEdit: true, remember: false })
})

const deposit = { Id: 1, Bokføringsdag: '2025-01-02', Transaksjonstype: 'INNSKUDD', Beløp: '10 000,00', Saldo: '10 000,00' }
const buy = { Id: 2, Bokføringsdag: '2025-01-03', Transaksjonstype: 'KJØPT', Verdipapir: 'Abc', ISIN: 'NO0000000001', Antall: 10, Kurs: '100,50', 'Totale Avgifter': 29, Beløp: '-1 034,00', Saldo: '8 966,00' }
const dividend = { Id: 3, Bokføringsdag: '2025-02-03', Transaksjonstype: 'UTBYTTE', Verdipapir: 'ABC', Antall: 10, Kurs: '2,5', Beløp: '25,00', Saldo: '8 991,00', Transaksjonstekst: 'UTBYTTE ABC 2,5 NOK' }
const withdrawal = { Id: 4, Bokføringsdag: '2025-02-04', Transaksjonstype: 'UTTAK INTERNET', Beløp: '-991,00', Saldo: '8 000,00' }
const all = [withdrawal, dividend, buy, deposit] // the broker lists the newest first

test('a file gives the right cash, shares and cost', async () => {
  assert.deepEqual(await load(file(...all)), { imported: 4, matched: 0, skipped: 0, errors: [] })
  assert.deepEqual(stored().map(t => [t.type, t.symbol, t.quantity, t.price, t.fees, t.amount]), [
    ['DEPOSIT', 'CASH', 10000, 1, 0, 10000],
    ['BUY', 'ABC', 10, 100.5, 29, -1034],
    ['DIVIDEND', 'CASH', 25, 1, 0, 25],
    ['WITHDRAWAL', 'CASH', -991, 1, 0, -991]
  ])
  assert.equal(cash(), 8000)
  assert.deepEqual(holdings(), [['ABC', 10, 103.4]])
})

test('importing the same file again changes nothing', async () => {
  await load(file(...all))
  assert.deepEqual(await load(file(...all)), { imported: 0, matched: 0, skipped: 4, errors: [] })
  assert.equal(stored().length, 4)
  assert.equal(cash(), 8000)
})

test('a newer file that overlaps adds only what is new', async () => {
  await load(file(buy, deposit))
  assert.deepEqual(await load(file(...all)), { imported: 2, matched: 0, skipped: 2, errors: [] })
  assert.equal(stored().length, 4)
  assert.equal(cash(), 8000)
})

const adjustments = () => stored().filter(t => t.type === 'SALDO_ADJUSTMENT').map(t => t.amount)

test('older transactions replace the adjustment for missing history', async () => {
  await load(file(withdrawal, dividend))
  assert.deepEqual(adjustments(), [8966])
  assert.equal(cash(), 8000)

  await load(file(buy))
  assert.deepEqual(adjustments(), [10000])
  await load(file(deposit))
  assert.deepEqual(adjustments(), [])
  assert.equal(stored().length, 4)
  assert.equal(cash(), 8000)
})

test('a gap in the middle can be filled in later', async () => {
  await load(file(withdrawal, dividend, deposit))
  assert.deepEqual(adjustments(), [-1034])
  await load(file(...all))
  assert.deepEqual(adjustments(), [])
  assert.equal(cash(), 8000)
})

test('an older import leaves later corrections by hand alone', async () => {
  await load(file(withdrawal, dividend, deposit))
  const values = { portfolioId: 'mine', symbol: 'CASH', quantity: 50, price: 1, amount: 50, updatedAt: new Date() }
  db.insert(tables.transactions).values({ ...values, id: 'by hand', type: 'DEPOSIT', date: new Date(2025, 1, 4) }).run()
  await load(file(buy))
  assert.equal(cash(), 8050)
})

test('a balance that never matched the cash does not hide a missing transaction', async () => {
  await load(file(withdrawal, dividend, buy, deposit))
  db.update(tables.transactions).set({ saldo: -5000 }).run()
  await load(file({ Id: 9, Bokføringsdag: '2025-01-10', Transaksjonstype: 'INNSKUDD', Beløp: 500 }))
  assert.equal(cash(), 8500)
  assert.deepEqual(adjustments(), [])
})

const typedIn = (id: string, type: string, symbol: string, quantity: number, price: number, amount: number, date: Date, notes: string | null = null) =>
  db.insert(tables.transactions).values({ id, portfolioId: 'mine', type, symbol, quantity, price, amount, date, notes, saldo: -5000, updatedAt: new Date() }).run()

test('entries typed in by hand are matched, not added again', async () => {
  typedIn('a', 'DEPOSIT', 'CASH', 10000, 1, 10000, new Date(2025, 0, 2), 'Sparing')
  typedIn('b', 'BUY', 'ABC', 10, 100, -1000, new Date(2025, 0, 6)) // rounded price, no fee and another day
  typedIn('c', 'DIVIDEND', 'ABC', 10, 2.5, 25, new Date(2025, 1, 3)) // booked on the share
  typedIn('d', 'WITHDRAWAL', 'CASH', 991, 1, -991, new Date(2025, 1, 1), 'Tur')
  const csv = file(...all.map(row => ({ ...row, Verifikationsnummer: `V${row.Id}` })))

  assert.deepEqual(await load(csv), { imported: 0, matched: 4, skipped: 0, errors: [] })
  assert.deepEqual(stored().map(t => [t.id, t.symbol, t.quantity, t.amount, t.date.getDate(), t.notes, t.verificationNumber]), [
    ['a', 'CASH', 10000, 10000, 2, 'Sparing', 'V1'],
    ['b', 'ABC', 10, -1034, 3, null, 'V2'],
    ['c', 'ABC', 10, 25, 3, 'UTBYTTE ABC 2,5 NOK', 'V3'],
    ['d', 'CASH', -991, -991, 4, 'Tur', 'V4']
  ])
  assert.equal(cash(), 8000)
  assert.deepEqual(holdings(), [['ABC', 10, 103.4]])

  assert.deepEqual(await load(csv), { imported: 0, matched: 0, skipped: 4, errors: [] })
  assert.equal(stored().length, 4)
})

test('an entry typed in by hand stands for one transaction only', async () => {
  typedIn('a', 'DEPOSIT', 'CASH', 500, 1, 500, new Date(2025, 0, 2))
  const row = (day: string, number: string) => ({ Id: number, Bokføringsdag: day, Transaksjonstype: 'INNSKUDD', Beløp: 500, Verifikationsnummer: number })
  const result = await load(file(row('2025-01-02', '1'), row('2025-01-03', '2'), row('2025-01-20', '3')))
  assert.deepEqual(result, { imported: 2, matched: 0, skipped: 1, errors: [] })
  assert.equal(cash(), 1500)
})

test('a similar trade is still imported', async () => {
  typedIn('a', 'BUY', 'ABC', 10, 100, -1000, new Date(2025, 0, 3))
  const row = { ...buy, Saldo: '', Verifikationsnummer: '1' }
  const result = await load(file({ ...row, Antall: 11, Beløp: -1134 }, { ...row, Kurs: 120, Beløp: -1229 }, { ...row, Verdipapir: 'XYZ' }, { ...row, Transaksjonstype: 'SALG', Beløp: 976 }, { ...row, Bokføringsdag: '2025-01-20' }))
  assert.deepEqual(result, { imported: 5, matched: 0, skipped: 0, errors: [] })
})

test('cash follows the balance from the broker', async () => {
  await load(file(deposit, { ...buy, Saldo: '8 900,00' }))
  assert.deepEqual(adjustments(), [-66])
  assert.equal(cash(), 8900)
})

test('lines that cannot be read are reported and the rest is imported', async () => {
  const result = await load(`${file(deposit, { ...buy, Bokføringsdag: '03.01.2025' }, { ...buy, Antall: 0 }, { ...buy, Transaksjonstype: 'NOE NYTT' })}\r\n"5"\t"2025-01-03"`) as { imported: number, skipped: number, errors: string[] }
  assert.equal(result.imported, 1)
  assert.equal(result.skipped, 1)
  assert.deepEqual(result.errors.map(error => error.split(':')[0]).sort(), ['Line 3', 'Line 4', 'Line 6'])
  assert.equal(cash(), 8966) // the broker's balance that day, also without the unreadable purchase
})

test('nobody can import into the portfolio of someone else', async () => {
  await assert.rejects(load(file(deposit), 'theirs'), /Portfolio not found/)
  assert.equal(stored().length, 0)
})

test('quotes and tabs inside a value are kept', () => {
  assert.deepEqual(parseCSVLine('"a\tb"\t"say ""hi"""\t\t1\r'), ['a\tb', 'say "hi"', '', '1'])
})
