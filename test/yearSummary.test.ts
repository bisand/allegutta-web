import assert from 'node:assert/strict'
import { test } from 'node:test'
import { INDEX } from '../server/lib/returns.ts'
import { summarizeYear, TAX_ON_GAINS } from '../server/lib/yearSummary.ts'

const tx = (date: string, symbol: string, type: string, amount: number, quantity = 0, price = 0, verificationNumber: string | null = '1') => ({
  date: new Date(date), symbol, isin: symbol === 'CASH' ? null : symbol, type, amount, quantity, price, fees: 0, costBasis: null, verificationNumber
})
const prices: Record<string, [number, number]> = { [INDEX]: [1000, 1100], AAA: [100, 130], OLD: [50, 0], NEW: [0, 30] }
const closeOn = (isin: string, day: string) => prices[isin]?.[day === '2025-12-31' ? 0 : 1] || undefined

const history = [
  tx('2025-01-01', 'CASH', 'DEPOSIT', 3000),
  tx('2025-01-02', 'AAA', 'BUY', -1000, 10, 100),
  tx('2025-01-02', 'OLD', 'BUY', -500, 10, 50),
  tx('2026-02-01', 'AAA', 'DIVIDEND', 40),
  tx('2026-03-01', 'CASH', 'DEPOSIT', 400),
  tx('2026-04-01', 'CASH', 'WITHDRAWAL', -1000),
  tx('2026-05-01', 'OLD', 'EXCHANGE_OUT', 0, 10, 0, '7'),
  tx('2026-05-01', 'NEW', 'EXCHANGE_IN', 0, 20, 0, '7'),
  tx('2026-06-01', 'AAA', 'SELL', 600, 5, 120, null),
  tx('2026-07-01', 'CASH', 'INTEREST_CHARGE', -10),
  tx('2026-07-02', 'CASH', 'SALDO_ADJUSTMENT', 0, 0, 0, null), // made by the import, not typed in
  tx('2027-01-02', 'CASH', 'DEPOSIT', 9999)
]

test('the year adds up, from the opening value to the value per share', () => {
  const year = summarizeYear(2026, history, closeOn, 10)!
  // 1500 in cash, 10 AAA at 100 and 10 OLD at 50; then 1530 in cash, 5 AAA at 130 and 20 NEW at 30
  assert.equal(year.opening, 3000)
  assert.equal(year.closing, 2780)
  assert.equal(year.gain, 380)
  assert.equal(year.opening + year.deposits + year.withdrawals + year.gain, year.closing)
  assert.deepEqual(year.companies, [
    { symbol: 'AAA', price: 250, dividends: 40 },
    { symbol: 'NEW', price: 100, dividends: 0 } // one company under two tickers
  ])
  assert.equal(year.companies.reduce((sum, c) => sum + c.price + c.dividends, year.other), year.gain)
  assert.equal(year.unrealised, 250)
  assert.equal(year.perShare, (2780 - 250 * TAX_ON_GAINS) / 10)
  assert.equal(Math.round(year.index), 10)
  assert.equal(year.trades.length, 1)
  assert.equal(year.unverified, 1)
})

test('entries from the file of the broker end up on the right company', () => {
  const year = summarizeYear(2026, [
    ...history.slice(0, -1),
    { ...tx('2026-08-01', 'CASH', 'DIVIDEND', 60), isin: 'AAA' },
    tx('2026-08-02', 'CASH', 'DIVIDEND', 5),
    tx('2026-09-01', 'NEW', 'REDEMPTION', 700, 20, 35),
    tx('2026-09-01', 'NEW', 'LIQUIDATION', 700, 20, 35), // the same payout again
    tx('2026-09-01', 'CASH', 'SALDO_ADJUSTMENT', -700, 0, 0, null)
  ], closeOn)!
  assert.deepEqual(year.companies, [
    { symbol: 'AAA', price: 250, dividends: 100 },
    { symbol: 'NEW', price: 200, dividends: 0 },
    { symbol: 'CASH', price: 0, dividends: 5 }
  ])
  assert.equal(year.other, -10)
  assert.equal(year.gain, 545)
})

test('the value per share is left out until the number of shares is known, and a year without prices gives nothing', () => {
  assert.equal(summarizeYear(2026, history, closeOn)!.perShare, null)
  assert.equal(summarizeYear(2026, history, () => undefined, 10), null)
})
