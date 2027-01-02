import { buildLots, type LotTransaction } from './fifo.ts'

export type Transaction = LotTransaction & { isin: string | null }

export interface PeriodReturn {
  period: 'today' | 'week' | 'month' | 'quarter' | 'thisYear' | 'year'
  value: number
  percent: number
  /** Shares without a closing price from the start of the period, estimated from our own trades */
  estimated: string[]
  /** Change in the Oslo Børs index in percent, dividends included */
  index: number | null
}

/** Key of the Oslo Børs Benchmark Index among the shares in market_data and price_history */
export const INDEX = 'OSEBX'

const DAY = 24 * 60 * 60_000
export const isoDay = (date: Date) => date.toISOString().slice(0, 10)
export const until = <T extends Transaction>(transactions: T[], day: string) => {
  const end = Date.parse(day) + DAY
  return transactions.filter(t => t.date.getTime() < end)
}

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

export type CloseOn = (isin: string, day: string) => number | undefined

/** Cash and shares at the close on the given day. Returns null before the portfolio started and when a price is unknown. */
export function valueOn(day: string, transactions: Transaction[], closeOn: CloseOn) {
  const earlier = until(transactions, day)
  if (!earlier.length) return null

  const cash = earlier.reduce((sum, t) => sum + (t.amount ?? 0), 0)
  const holdings = new Map<string, { value: number, cost: number }>()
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
    holdings.set(symbol, { value: quantity * price, cost: lots.reduce((sum, lot) => sum + lot.cost, 0) })
  }
  const value = [...holdings.values()].reduce((sum, holding) => sum + holding.value, cash)
  return { value, estimated, cash, holdings }
}

/**
 * Gain since the close on the given day, without what the owners paid in or took out. The percentage is measured against
 * the starting value plus deposits and withdrawals weighted by how long they counted (modified Dietz).
 * Expects the transactions oldest first. Returns null when the starting value is unknown.
 */
export function returnSince(day: string, today: string, transactions: Transaction[], closeOn: CloseOn, valueNow: number, opening = valueOn(day, transactions, closeOn)) {
  if (!opening) return null
  const { value: start, estimated } = opening

  const length = Date.parse(today) - Date.parse(day)
  const dayEnd = Date.parse(day) + DAY
  let flows = 0
  let weighted = 0
  for (const t of transactions) {
    if (t.date.getTime() < dayEnd || t.symbol !== 'CASH' || !['DEPOSIT', 'WITHDRAWAL'].includes(t.type)) continue
    flows += t.amount ?? 0
    weighted += (t.amount ?? 0) * Math.max(0, Date.parse(today) - Date.parse(isoDay(t.date))) / length
  }
  const base = start + weighted
  if (base <= 0) return null
  const value = Math.round(valueNow - start - flows) // whole kroner, as shown, so a fraction of a krone is not red or green
  return { value, percent: value / base * 100, estimated }
}

/** A closing price can be some days old after weekends and holidays */
export const oldestClose = (day: string) => isoDay(new Date(Date.parse(day) - 10 * DAY))

export interface Development {
  period: PeriodReturn['period']
  /** Return in percent since the period started, at the close of each trading day */
  points: { date: string, portfolio: number, index: number | null }[]
}

/** The same return as in returnSince, for each trading day in every period */
export function developments(today: string, tradingDays: string[], transactions: Transaction[], closeOn: CloseOn): Development[] {
  const values = new Map<string, ReturnType<typeof valueOn>>()
  const valueAt = (day: string) => {
    if (!values.has(day)) values.set(day, valueOn(day, transactions, closeOn))
    return values.get(day)!
  }
  return periodStarts(today).flatMap(([period, start]) => {
    const opening = valueAt(start)
    if (!opening) return []
    const indexStart = closeOn(INDEX, start)
    const points = tradingDays.filter(day => day > start && day <= today).flatMap((day) => {
      const now = valueAt(day)
      const result = now && returnSince(start, day, until(transactions, day), closeOn, now.value, opening)
      const index = closeOn(INDEX, day)
      return result ? { date: day, portfolio: result.percent, index: index && indexStart ? (index / indexStart - 1) * 100 : null } : []
    })
    return { period, points: [{ date: start, portfolio: 0, index: indexStart ? 0 : null }, ...points] }
  })
}
