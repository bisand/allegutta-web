import { buildLots, type LotTransaction } from './fifo.ts'

type Transaction = LotTransaction & { isin: string | null }

export interface PeriodReturn {
  period: 'today' | 'week' | 'month' | 'quarter' | 'thisYear' | 'year'
  value: number
  percent: number
  /** Shares without a closing price from the start of the period, estimated from our own trades */
  estimated: string[]
}

const DAY = 24 * 60 * 60_000
const isoDay = (date: Date) => date.toISOString().slice(0, 10)

/** The last day before each period starts */
export function periodStarts(today: string): [PeriodReturn['period'], string][] {
  const [year, month, day] = today.split('-').map(Number) as [number, number, number]
  const monthsAgo = (n: number) => {
    const lastDay = new Date(Date.UTC(year, month - n, 0)).getUTCDate()
    return isoDay(new Date(Date.UTC(year, month - 1 - n, Math.min(day, lastDay))))
  }
  return [
    ['week', isoDay(new Date(Date.UTC(year, month - 1, day - 7)))],
    ['month', monthsAgo(1)],
    ['quarter', monthsAgo(3)],
    ['thisYear', `${year - 1}-12-31`],
    ['year', monthsAgo(12)]
  ]
}

/** Price on a straight line between our own trades before and after the day */
function tradePrice(transactions: Transaction[], symbol: string, day: string) {
  const trades = transactions.filter(t => t.symbol === symbol && ['BUY', 'SELL'].includes(t.type) && t.price > 0)
  const before = trades.findLast(t => isoDay(t.date) <= day)
  const after = trades.find(t => isoDay(t.date) > day)
  if (!before || !after) return (before ?? after)?.price
  const time = Date.parse(day)
  return before.price + (after.price - before.price) * Math.max(0, time - before.date.getTime()) / (after.date.getTime() - before.date.getTime())
}

/**
 * Gain since the close on the given day, without what the owners paid in or took out. The percentage is measured against
 * the starting value plus deposits and withdrawals weighted by how long they counted (modified Dietz).
 * Expects the transactions oldest first. Returns null when the starting value is unknown.
 */
export function returnSince(day: string, today: string, transactions: Transaction[], closeOn: (isin: string, day: string) => number | undefined, valueNow: number) {
  const earlier = transactions.filter(t => isoDay(t.date) <= day)
  if (!earlier.length) return null

  let start = earlier.reduce((sum, t) => sum + (t.amount ?? 0), 0)
  const estimated: string[] = []
  for (const [symbol, lots] of buildLots(earlier.filter(t => t.symbol !== 'CASH'), () => {})) {
    const quantity = lots.reduce((sum, lot) => sum + lot.quantity, 0)
    if (quantity < 1e-6) continue
    const isin = transactions.find(t => t.symbol === symbol)?.isin
    let price = isin ? closeOn(isin, day) : undefined
    if (price === undefined) {
      price = tradePrice(transactions, symbol, day)
      if (price === undefined) return null
      estimated.push(symbol)
    }
    start += quantity * price
  }

  const length = Date.parse(today) - Date.parse(day)
  let flows = 0
  let weighted = 0
  for (const t of transactions) {
    if (isoDay(t.date) <= day || t.symbol !== 'CASH' || !['DEPOSIT', 'WITHDRAWAL'].includes(t.type)) continue
    flows += t.amount ?? 0
    weighted += (t.amount ?? 0) * Math.max(0, Date.parse(today) - Date.parse(isoDay(t.date))) / length
  }
  const base = start + weighted
  if (base <= 0) return null
  const value = valueNow - start - flows
  return { value, percent: value / base * 100, estimated }
}

/** A closing price can be some days old after weekends and holidays */
export const oldestClose = (day: string) => isoDay(new Date(Date.parse(day) - 10 * DAY))
