import { pairConversions } from './fifo.ts'
import { INDEX, isoDay, returnSince, until, valueOn, type CloseOn, type Transaction } from './returns.ts'

/** 22 % times 1.72, the tax on share gains since 2024. The club subtracts it from the unrealised gain when it values a share. */
export const TAX_ON_GAINS = 0.3784

/**
 * The year from close to close. Opening value + deposits + withdrawals + return always equals the closing value, and the
 * companies and other together equal the return. Expects the transactions oldest first. Returns null without prices for both ends.
 */
export function summarizeYear<T extends Transaction>(year: number, transactions: T[], closeOn: CloseOn, shares?: number) {
  const start = `${year - 1}-12-31`
  const end = `${year}-12-31`
  const history = until(transactions, end)
  const during = history.slice(until(transactions, start).length)
  const indexStart = closeOn(INDEX, start)
  const indexEnd = closeOn(INDEX, end)
  const opening = valueOn(start, transactions, closeOn)
  const closing = valueOn(end, transactions, closeOn)
  if (!indexStart || !indexEnd || !opening || !closing) return null
  const result = returnSince(start, end, history, closeOn, closing.value, opening)
  if (!result) return null

  const sum = (type: string) => during.filter(t => t.symbol === 'CASH' && t.type === type).reduce((total, t) => total + (t.amount ?? 0), 0)
  const deposits = sum('DEPOSIT')
  const withdrawals = sum('WITHDRAWAL')

  // A company that changed ticker during the year is one company
  const renamed = new Map([...pairConversions(history)].map(([to, from]) => [from.symbol, to.symbol]))
  const current = (symbol: string) => {
    const seen = new Set<string>()
    while (renamed.has(symbol) && !seen.has(symbol)) {
      seen.add(symbol)
      symbol = renamed.get(symbol)!
    }
    return symbol
  }
  const companies = new Map<string, { symbol: string, price: number, dividends: number }>()
  const company = (symbol: string) => {
    const key = current(symbol)
    if (!companies.has(key)) companies.set(key, { symbol: key, price: 0, dividends: 0 })
    return companies.get(key)!
  }
  for (const [symbol, holding] of opening.holdings) company(symbol).price -= holding.value
  for (const [symbol, holding] of closing.holdings) company(symbol).price += holding.value
  const symbolOf = new Map(history.filter(t => t.symbol !== 'CASH' && t.isin).map(t => [t.isin, t.symbol]))
  let other = 0
  for (const t of during) {
    const amount = t.amount ?? 0
    if (t.symbol === 'CASH' && ['DEPOSIT', 'WITHDRAWAL'].includes(t.type)) continue
    // The broker's file has dividends on CASH with the ISIN of the company, and books some takeovers twice with an adjustment the same day
    const symbol = t.symbol !== 'CASH' ? t.symbol
      : t.type === 'DIVIDEND' ? symbolOf.get(t.isin) ?? 'CASH' // typed in without a company
        : t.type === 'SALDO_ADJUSTMENT' ? during.find(p => p.symbol !== 'CASH' && isoDay(p.date) === isoDay(t.date) && Math.abs((p.amount ?? 0) + amount) < 0.01 && amount)?.symbol
          : undefined
    // It also books share premium payouts as DEPOSIT on the security
    if (symbol) company(symbol)[['DIVIDEND', 'DEPOSIT'].includes(t.type) ? 'dividends' : 'price'] += amount
    else other += amount
  }

  const unrealised = [...closing.holdings.values()].reduce((total, holding) => total + holding.value - holding.cost, 0)
  const tax = unrealised * TAX_ON_GAINS
  return {
    year,
    opening: opening.value,
    deposits,
    withdrawals,
    gain: closing.value - opening.value - deposits - withdrawals,
    percent: result.percent,
    estimated: opening.estimated.concat(closing.estimated),
    index: (indexEnd / indexStart - 1) * 100,
    closing: closing.value,
    cash: closing.cash,
    unrealised,
    tax,
    shares: shares ?? null,
    perShare: shares ? (closing.value - tax) / shares : null,
    companies: [...companies.values()].filter(c => Math.abs(c.price) + Math.abs(c.dividends) > 0.5).sort((a, b) => b.price + b.dividends - a.price - a.dividends),
    other,
    trades: during.filter(t => ['BUY', 'SELL'].includes(t.type)),
    /** Entries typed in by hand have no number from the broker until the broker's file is imported */
    unverified: history.filter(t => !t.verificationNumber && t.type !== 'SALDO_ADJUSTMENT').length
  }
}
