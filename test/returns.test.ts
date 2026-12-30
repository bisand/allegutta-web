import assert from 'node:assert/strict'
import { test } from 'node:test'
import { periodStarts, returnSince } from '../server/lib/returns.ts'

const tx = (date: string, symbol: string, type: string, amount: number, quantity = 0, price = 0) => ({
  date: new Date(date), symbol, isin: symbol === 'CASH' ? null : `ISIN-${symbol}`, type, amount, quantity, price, fees: 0, costBasis: null, verificationNumber: null
})
const history = [
  tx('2025-01-01', 'CASH', 'DEPOSIT', 2000),
  tx('2025-01-02', 'AAA', 'BUY', -1000, 10, 100)
]
const close = (price?: number) => () => price

test('periods start the day before, and short months are respected', () => {
  assert.deepEqual(Object.fromEntries(periodStarts('2026-05-31')), {
    week: '2026-05-24', month: '2026-04-30', quarter: '2026-02-28', thisYear: '2025-12-31', year: '2025-05-31'
  })
  assert.equal(Object.fromEntries(periodStarts('2026-01-15')).quarter, '2025-10-15')
  assert.equal(Object.fromEntries(periodStarts('2028-02-29')).year, '2027-02-28')
})

test('return is measured from the value at the start, cash included', () => {
  // 1000 in cash and 10 shares at 110 = 2100, worth 2310 now
  assert.deepEqual(returnSince('2026-01-01', '2026-01-11', history, close(110), 2310), { value: 210, percent: 10, estimated: [] })
})

test('deposits and withdrawals are not counted as return', () => {
  const flows = [...history, tx('2026-01-06', 'CASH', 'DEPOSIT', 1000), tx('2026-01-11', 'CASH', 'WITHDRAWAL', -500)]
  const result = returnSince('2026-01-01', '2026-01-11', flows, close(100), 2500)!
  assert.equal(result.value, 0)
  // Halfway through, the deposit counts half
  assert.equal(returnSince('2026-01-01', '2026-01-11', flows, close(100), 2750)!.percent, 10)
})

test('dividends and trades inside the period are part of the return', () => {
  const later = [...history, tx('2026-01-05', 'AAA', 'DIVIDEND', 50), tx('2026-01-06', 'AAA', 'SELL', 1200, 10, 120)]
  assert.equal(returnSince('2026-01-01', '2026-01-11', later, close(100), 2250)!.value, 250)
})

test('a missing price is estimated between our own trades and reported', () => {
  const sold = [...history, tx('2025-01-22', 'AAA', 'SELL', 1200, 10, 120)]
  const result = returnSince('2025-01-12', '2025-01-31', sold, close(undefined), 2200)!
  assert.deepEqual(result.estimated, ['AAA'])
  assert.equal(Math.round(result.value), 100) // 110 is halfway
})

test('nothing is shown for a period that starts before the portfolio', () => {
  assert.equal(returnSince('2024-12-31', '2025-01-31', history, close(100), 2000), null)
})
