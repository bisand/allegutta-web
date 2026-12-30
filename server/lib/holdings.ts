import { asc, eq, inArray, or, sql } from 'drizzle-orm'
import db, { tables } from './db'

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
