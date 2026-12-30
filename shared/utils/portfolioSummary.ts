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
}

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
  const dividends = sum(flows.filter(f => f.type === 'DIVIDEND' || (f.type === 'DEPOSIT' && f.symbol !== 'CASH')), f => f.amount)

  // Change is measured against yesterday's value, so the percentage matches what the exchange reports
  const dailyChangeValue = sum(holdings.filter(h => h.currentPrice), h => h.quantity * (h.regularMarketChange ?? 0))
  const previousValue = marketValue - dailyChangeValue

  return {
    marketValue,
    cashBalance,
    totalValue,
    costBasis,
    deposits,
    netDeposits,
    dividends,
    realised: totalValue - netDeposits - dividends - unrealised,
    unrealised,
    totalReturn: totalValue - netDeposits,
    dailyChangeValue,
    dailyChangePercentage: previousValue > 0 ? dailyChangeValue / previousValue * 100 : 0
  }
}

export type PortfolioSummary = ReturnType<typeof summarizePortfolio>
