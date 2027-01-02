export interface ValuedHolding {
  quantity: number
  avgPrice: number
  currentPrice?: number | null
  regularMarketChange?: number | null
}

export interface CashFlow {
  type: string
  symbol: string
  amount: number
  year: number
}

const isDividend = (f: CashFlow) => f.type === 'DIVIDEND' || (f.type === 'DEPOSIT' && f.symbol !== 'CASH')

export const holdingValue = (h: ValuedHolding) => h.quantity * (h.currentPrice || h.avgPrice)
export const holdingCost = (h: ValuedHolding) => h.quantity * h.avgPrice
export const holdingGain = (h: ValuedHolding) => holdingValue(h) - holdingCost(h)
export const holdingGainPercent = (h: ValuedHolding) => holdingCost(h) ? holdingGain(h) / holdingCost(h) * 100 : 0

/** netDeposits + dividends + realised + unrealised always equals totalValue */
export function summarizePortfolio(holdings: ValuedHolding[], cashBalance: number, flows: CashFlow[]) {
  const sum = <T>(items: T[], value: (item: T) => number) => items.reduce((total, item) => total + value(item), 0)

  const marketValue = sum(holdings, holdingValue)
  const costBasis = sum(holdings, holdingCost)
  const unrealised = marketValue - costBasis
  const totalValue = marketValue + cashBalance

  // The broker books share premium payouts as DEPOSIT on the security; only deposits on CASH come from the owners
  const ownerFlow = (type: string) => sum(flows.filter(f => f.symbol === 'CASH' && f.type === type), f => f.amount)
  const deposits = ownerFlow('DEPOSIT')
  const netDeposits = deposits + ownerFlow('WITHDRAWAL')
  const payouts = flows.filter(isDividend)
  const dividends = sum(payouts, f => f.amount)
  // Every year from the first payout to the last, also those without any
  const payoutYears = payouts.map(f => f.year)
  const firstYear = Math.min(...payoutYears)
  const dividendsPerYear = Array.from({ length: payouts.length && Math.max(...payoutYears) - firstYear + 1 }, (_, i) => ({
    year: firstYear + i,
    amount: sum(payouts.filter(f => f.year === firstYear + i), f => f.amount)
  }))

  const dailyChangeValue = sum(holdings.filter(h => h.currentPrice), h => h.quantity * (h.regularMarketChange ?? 0))

  return {
    marketValue,
    cashBalance,
    totalValue,
    costBasis,
    deposits,
    netDeposits,
    dividends,
    dividendsPerYear,
    realised: totalValue - netDeposits - dividends - unrealised,
    unrealised,
    totalReturn: totalValue - netDeposits,
    dailyChangeValue
  }
}

/** Overnight, in weekends and on holidays the latest change is from the last trading day, not from today */
export function dayLabel(holdings: { regularMarketTime?: string | Date | null }[], now = new Date()): 'today' | 'lastTradingDay' {
  const day = (date: Date) => date.toLocaleDateString('sv-SE', { timeZone: 'Europe/Oslo' })
  return holdings.some(h => h.regularMarketTime && day(new Date(h.regularMarketTime)) === day(now)) ? 'today' : 'lastTradingDay'
}

/** Last year in Oslo time */
export const lastFinishedYear = (now = new Date()) => Number(now.toLocaleDateString('sv-SE', { timeZone: 'Europe/Oslo' }).slice(0, 4)) - 1

export type PortfolioSummary = ReturnType<typeof summarizePortfolio>
