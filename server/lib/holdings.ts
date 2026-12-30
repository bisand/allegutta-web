import prisma from './prisma'

/** Holdings joined with market data, by ISIN first and symbol second */
export async function getHoldingsWithMarketData(portfolioId: string) {
  const holdings = await prisma.holdings.findMany({ where: { portfolioId }, orderBy: { symbol: 'asc' } })
  const marketData = await prisma.market_data.findMany({
    where: {
      OR: [
        { isin: { in: holdings.flatMap(h => h.isin ?? []) } },
        { symbol: { in: holdings.map(h => h.symbol) } }
      ]
    }
  })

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
  const flows = await prisma.transactions.groupBy({
    by: ['type', 'symbol'],
    where: { portfolioId },
    _sum: { amount: true }
  })
  const summary = summarizePortfolio(holdings, cashBalance, flows.map(f => ({ type: f.type, symbol: f.symbol, amount: f._sum.amount ?? 0 })))
  return { holdings, summary }
}
