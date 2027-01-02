import { and, asc, between, desc, eq, inArray, or, sql } from 'drizzle-orm'
import db, { tables } from './db'
import { developments, INDEX, oldestClose, periodStarts, returnSince, type PeriodReturn } from './returns'
import { summarizeYear } from './yearSummary'

/** Holdings joined with market data, by ISIN first and symbol second */
export async function getHoldingsWithMarketData(portfolioId: string) {
  const holdings = db.select().from(tables.holdings)
    .where(eq(tables.holdings.portfolioId, portfolioId))
    .orderBy(asc(tables.holdings.symbol))
    .all()
  const marketData = db.select().from(tables.marketData)
    .where(or(
      inArray(tables.marketData.isin, holdings.flatMap(h => h.isin ?? [])),
      inArray(tables.marketData.symbol, holdings.map(h => h.symbol))
    ))
    .all()

  return holdings.map((holding) => {
    const md = marketData.find(m => m.isin === holding.isin) ?? marketData.find(m => m.symbol === holding.symbol)
    return {
      ...holding,
      currentPrice: md?.currentPrice ?? null,
      regularMarketChange: md?.regularMarketChange ?? null,
      regularMarketChangePercent: md?.regularMarketChangePercent ?? null,
      regularMarketPreviousClose: md?.regularMarketPreviousClose ?? null,
      regularMarketTime: md?.regularMarketTime ?? null,
      regularMarketVolume: md?.regularMarketVolume ?? null,
      lastUpdated: md?.lastUpdated ?? null,
      instrumentName: md?.longName || md?.shortName || null,
      symbolYahoo: md?.symbolYahoo || null
    }
  })
}

export async function getPortfolioSummary(portfolioId: string, cashBalance: number) {
  const holdings = await getHoldingsWithMarketData(portfolioId)
  const year = sql<number>`CAST(strftime('%Y', ${tables.transactions.date} / 1000, 'unixepoch') AS INTEGER)`
  const flows = db.select({ type: tables.transactions.type, symbol: tables.transactions.symbol, year, amount: sql<number>`COALESCE(SUM(${tables.transactions.amount}), 0)` })
    .from(tables.transactions)
    .where(eq(tables.transactions.portfolioId, portfolioId))
    .groupBy(tables.transactions.type, tables.transactions.symbol, year)
    .all()
  const summary = summarizePortfolio(holdings, cashBalance, flows)
  return { holdings, summary }
}

const todayInOslo = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Oslo' }) // yyyy-mm-dd

const oldestFirst = (portfolioId: string) => db.select().from(tables.transactions)
  .where(eq(tables.transactions.portfolioId, portfolioId))
  .orderBy(asc(tables.transactions.date), sql`rowid`)
  .all()

/** Return in percent for each trading day in the periods we have prices for */
export function getDevelopments(portfolioId: string) {
  const history = db.select().from(tables.priceHistory).orderBy(asc(tables.priceHistory.date)).all()
  const prices = Map.groupBy(history, price => price.isin)
  const closeOn = (isin: string, day: string) => {
    const price = prices.get(isin)?.findLast(price => price.date <= day)
    return price && price.date >= oldestClose(day) ? price.close : undefined
  }
  const tradingDays = [...new Set(history.map(price => price.date))]
  return developments(todayInOslo(), tradingDays, oldestFirst(portfolioId), closeOn)
}

/** Close on the day, or the last one before it when that is not too old */
const closeOn = (isin: string, day: string) => db.select({ close: tables.priceHistory.close }).from(tables.priceHistory)
  .where(and(eq(tables.priceHistory.isin, isin), between(tables.priceHistory.date, oldestClose(day), day)))
  .orderBy(desc(tables.priceHistory.date))
  .get()?.close

/** Figures for a year that is over, or null when we have no prices from it */
export function getYearSummary(portfolioId: string, year: number) {
  if (`${year}` >= todayInOslo().slice(0, 4)) return null
  const portfolio = db.select().from(tables.portfolios).where(eq(tables.portfolios.id, portfolioId)).get()
  const transactions = oldestFirst(portfolioId)
  const summary = portfolio && summarizeYear(year, transactions, closeOn, portfolio.shareCounts?.[year])
  if (!summary) return null

  const marketData = db.select().from(tables.marketData).all()
  const nameOf = (symbol: string) => {
    const isin = transactions.findLast(t => t.symbol === symbol)?.isin
    const md = marketData.find(m => m.isin === isin) ?? marketData.find(m => m.symbol === symbol)
    return md?.longName || md?.shortName || symbol
  }
  return {
    ...summary,
    currency: portfolio.currency,
    portfolioName: portfolio.name,
    companies: summary.companies.map(company => ({ ...company, name: nameOf(company.symbol) })),
    trades: summary.trades.map(t => ({ id: t.id, date: t.date, type: t.type, quantity: t.quantity, price: t.price, amount: t.amount, name: nameOf(t.symbol) }))
  }
}

/** Return today and over the periods we have prices for */
export function getReturns(portfolioId: string, { totalValue, dailyChangeValue }: { totalValue: number, dailyChangeValue: number }): PeriodReturn[] {
  const transactions = oldestFirst(portfolioId)
  const today = todayInOslo()
  const yesterday = totalValue - dailyChangeValue
  const index = db.select().from(tables.marketData).where(eq(tables.marketData.isin, INDEX)).get()
  const indexSince = (day: string) => {
    const start = closeOn(INDEX, day)
    return start && index?.currentPrice ? (index.currentPrice / start - 1) * 100 : null
  }
  return [
    { period: 'today', value: dailyChangeValue, percent: yesterday > 0 ? dailyChangeValue / yesterday * 100 : 0, estimated: [], index: index?.regularMarketChangePercent ?? null },
    ...periodStarts(today).flatMap(([period, day]) => {
      const result = returnSince(day, today, transactions, closeOn, totalValue)
      return result ? { period, ...result, index: indexSince(day) } : []
    })
  ]
}
