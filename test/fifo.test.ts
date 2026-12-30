import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildLots, type LotTransaction } from '../server/lib/fifo.ts'

const tx = (day: string, type: string, symbol: string, quantity: number, price = 1, fees = 0, extra: Partial<LotTransaction> = {}): LotTransaction =>
  ({ type, symbol, quantity, price, fees, amount: 0, costBasis: null, date: new Date(day), verificationNumber: null, ...extra })

const held = (transactions: LotTransaction[], symbol: string) => {
  const lots = buildLots(transactions).get(symbol) ?? []
  const sum = (key: 'quantity' | 'cost') => Math.round(lots.reduce((total, lot) => total + lot[key], 0) * 100) / 100
  return { quantity: sum('quantity'), cost: sum('cost') }
}

test('sells the oldest shares first, and buying fees are part of the cost', () => {
  const trades = [tx('2024-01-01', 'BUY', 'A', 10, 100, 29), tx('2024-02-01', 'BUY', 'A', 10, 200, 29), tx('2024-03-01', 'SELL', 'A', 15, 300, 29)]
  assert.deepEqual(held(trades, 'A'), { quantity: 5, cost: 1014.5 })
})

const renamed = [
  tx('2020-01-06', 'BUY', 'OLD', 100, 110, 50),
  tx('2021-01-05', 'BUY', 'OLD', 100, 60, 50),
  tx('2022-01-05', 'SELL', 'OLD', 40, 115, 29),
  tx('2023-01-05', 'EXCHANGE_IN', 'NEW', 160, 1, 0, { verificationNumber: '1' }), // listed before the outgoing entry on purpose
  tx('2023-01-05', 'EXCHANGE_OUT', 'OLD', 160, 1, 0, { verificationNumber: '1' })
]

test('a name change keeps the cost of every purchase', () => {
  assert.deepEqual(held(renamed, 'NEW'), { quantity: 160, cost: 12680 })
  assert.deepEqual(held(renamed, 'OLD'), { quantity: 0, cost: 0 })
})

test('every sale reduces the holding, whatever its size', () => {
  const later = [...renamed, tx('2024-01-05', 'SELL', 'NEW', 80, 200, 29), tx('2024-02-05', 'SELL', 'NEW', 68, 200, 29)]
  assert.deepEqual(held(later, 'NEW'), { quantity: 12, cost: 726 })
})

test('a split keeps the total cost, and a later sale uses the oldest of the converted shares', () => {
  const split = [
    tx('2020-01-06', 'BUY', 'OLD', 100, 200, 50),
    tx('2021-01-05', 'BUY', 'OLD', 50, 300, 50),
    tx('2021-06-05', 'SELL', 'OLD', 60, 400, 29),
    tx('2022-01-05', 'LIQUIDATION', 'OLD', 90, 1, 0, { verificationNumber: '2' }),
    tx('2022-01-05', 'SPIN_OFF_IN', 'NEW', 180, 1, 0, { verificationNumber: '2' })
  ]
  assert.deepEqual(held(split, 'NEW'), { quantity: 180, cost: 23070 })
  assert.deepEqual(held([...split, tx('2024-01-05', 'SELL', 'NEW', 80)], 'NEW'), { quantity: 100, cost: 15050 })
})

test('repaid capital lowers the cost, and a reverse split carries it on', () => {
  const repaid = [
    tx('2020-01-06', 'BUY', 'OLD', 1000, 5, 50),
    tx('2021-01-05', 'BUY', 'OLD', 1000, 3, 50),
    tx('2022-01-05', 'REFUND', 'OLD', 2000, 1),
    tx('2022-06-05', 'REFUND', 'OLD', 2000, 0.5),
    tx('2023-01-05', 'LIQUIDATION', 'OLD', 2000, 1, 0, { verificationNumber: '3' }),
    tx('2023-01-05', 'SPIN_OFF_IN', 'NEW', 100, 1, 0, { verificationNumber: '3' })
  ]
  assert.deepEqual(held(repaid, 'NEW'), { quantity: 100, cost: 5100 })
})

test('a fraction that is paid out is removed once', () => {
  const fraction = [
    tx('2025-01-02', 'SPIN_OFF_IN', 'A', 100.4, 50, 0, { costBasis: 5020 }),
    tx('2025-01-04', 'DECIMAL_WITHDRAWAL', 'A', 0.4, 50),
    tx('2025-01-04', 'DECIMAL_LIQUIDATION', 'A', 0.4, 50)
  ]
  assert.deepEqual(held(fraction, 'A'), { quantity: 100, cost: 5000 })
})
