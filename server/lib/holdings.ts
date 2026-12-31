import { and, asc, between, desc, eq, inArray, or, sql } from 'drizzle-orm'
import db, { tables } from './db'
import { developments, INDEX, oldestClose, periodStarts, returnSince, type PeriodReturn } from './returns'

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
  const flows = db.select({ type: tables.transactions.type, symbol: tables.transactions.symbol, amount: sql<number>`COALESCE(SUM(${tables.transactions.amount}), 0)` })
    .from(tables.transactions)
    .where(eq(tables.transactions.portfolioId, portfolioId))
    .groupBy(tables.transactions.type, tables.transactions.symbol)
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

/** Return today and over the periods we have prices for */
export function getReturns(portfolioId: string, { totalValue, dailyChangeValue }: { totalValue: number, dailyChangeValue: number }): PeriodReturn[] {
  const transactions = oldestFirst(portfolioId)
  const closeOn = (isin: string, day: string) => db.select({ close: tables.priceHistory.close }).from(tables.priceHistory)
    .where(and(eq(tables.priceHistory.isin, isin), between(tables.priceHistory.date, oldestClose(day), day)))
    .orderBy(desc(tables.priceHistory.date))
    .get()?.close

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
