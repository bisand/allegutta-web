import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cashImpact, hideAccountNumbers } from '../shared/utils/transactions.ts'
import { dayLabel, summarizePortfolio } from '../shared/utils/portfolioSummary.ts'

test('fees reduce cash on both buys and sells', () => {
  assert.equal(cashImpact('BUY', 10, 100, 29), -1029)
  assert.equal(cashImpact('SELL', 10, 100, 29), 971)
})

test('cash types follow their direction whatever sign the quantity has', () => {
  assert.equal(cashImpact('WITHDRAWAL', -500, 1), -500)
  assert.equal(cashImpact('WITHDRAWAL', 500, 1), -500)
  assert.equal(cashImpact('DIVIDEND', 500, 1), 500)
  assert.equal(cashImpact('SALDO_ADJUSTMENT', -27.5, 1), -27.5)
})

test('share movements do not touch cash', () => {
  for (const type of ['EXCHANGE_IN', 'EXCHANGE_OUT', 'SPIN_OFF_IN', 'TRANSFER_IN', 'RIGHTS_ALLOCATION']) {
    assert.equal(cashImpact(type, 100, 5), 0)
  }
})

test('the summary adds up and separates payouts from deposits', () => {
  // 1000 in, 200 out, buy 10 @ 50, sell 5 @ 60, 20 dividend, 10 premium payout booked on the share
  const s = summarizePortfolio(
    [{ quantity: 5, avgPrice: 50, currentPrice: 55, regularMarketChange: 5 }],
    1000 - 200 - 500 + 300 + 20 + 10,
    [
      { type: 'DEPOSIT', symbol: 'CASH', amount: 1000, year: 2001 },
      { type: 'WITHDRAWAL', symbol: 'CASH', amount: -200, year: 2002 },
      { type: 'DIVIDEND', symbol: 'CASH', amount: 20, year: 2001 },
      { type: 'DEPOSIT', symbol: 'ABC', amount: 10, year: 2003 },
      { type: 'BUY', symbol: 'ABC', amount: -500, year: 2001 },
      { type: 'SELL', symbol: 'ABC', amount: 300, year: 2004 }
    ]
  )
  assert.equal(s.totalValue, 905)
  assert.equal(s.deposits, 1000)
  assert.equal(s.netDeposits, 800)
  assert.equal(s.dividends, 30)
  assert.deepEqual(s.dividendsPerYear, [{ year: 2001, amount: 20 }, { year: 2002, amount: 0 }, { year: 2003, amount: 10 }])
  assert.deepEqual(summarizePortfolio([], 0, []).dividendsPerYear, [])
  assert.equal(s.unrealised, 25)
  assert.equal(s.realised, 50)
  assert.equal(s.totalReturn, 105)
  assert.equal(s.dailyChangeValue, 25)
})

test('account numbers are hidden from notes, other numbers are not', () => {
  assert.equal(hideAccountNumbers('Uttak til konto 12345678901'), 'Uttak til konto •••')
  assert.equal(hideAccountNumbers('Fra 1234.56.78901 og 1234 56 78901'), 'Fra ••• og •••')
  for (const note of [null, '', 'UTBYTTE A 2.09489 NOK/AKSJE', 'Expected: 123456.78, Adjustment: -0.12345678901234']) {
    assert.equal(hideAccountNumbers(note), note)
  }
})

test('the latest change is only called today when shares were traded today in Oslo', () => {
  const holdings = [{ regularMarketTime: null }, { regularMarketTime: '2025-03-04T15:25:00Z' }]
  assert.equal(dayLabel(holdings, new Date('2025-03-04T22:30:00Z')), 'today')
  assert.equal(dayLabel(holdings, new Date('2025-03-04T23:30:00Z')), 'lastTradingDay') // past midnight in Oslo
  assert.equal(dayLabel([]), 'lastTradingDay')
})
