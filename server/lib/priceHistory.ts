import { eq, isNotNull, max, sql } from 'drizzle-orm'
import db, { tables } from './db'
import { fetchWithRetry } from '../utils/fetchWithRetry'

interface Chart {
  meta: { gmtoffset: number }
  timestamp?: number[]
  indicators: { quote: { close?: (number | null)[] }[] }
  events?: { splits?: Record<string, { date: number, numerator: number, denominator: number }> }
}

/** Fetches recent closing prices for every share we have price data for, or two years the first time. */
export async function savePriceHistory() {
  const shares = db.select({ isin: tables.marketData.isin, symbolYahoo: tables.marketData.symbolYahoo }).from(tables.marketData).where(isNotNull(tables.marketData.symbolYahoo)).all()
  const recently = new Date(Date.now() - 25 * 24 * 60 * 60_000).toISOString().slice(0, 10)

  for (const { isin, symbolYahoo } of shares) {
    const last = db.select({ date: max(tables.priceHistory.date) }).from(tables.priceHistory).where(eq(tables.priceHistory.isin, isin)).get()?.date
    const range = last && last > recently ? '1mo' : '2y'
    const response = await fetchWithRetry(
      `https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbolYahoo!)}?range=${range}&interval=1d&events=split`,
      { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(15_000) }
    )
    if (response.status === 404) continue // delisted
    if (!response.ok) throw new Error(`Price history for ${symbolYahoo}: ${response.status}`)

    const chart = ((await response.json()) as { chart: { result?: Chart[] } }).chart.result?.[0]
    const splits = Object.values(chart?.events?.splits ?? {})
    const rows = (chart?.timestamp ?? []).flatMap((time, i) => {
      const close = chart!.indicators.quote[0]?.close?.[i]
      if (!close) return []
      const later = splits.filter(split => split.date > time).reduce((ratio, split) => ratio * split.numerator / split.denominator, 1)
      return { isin, date: new Date((time + chart!.meta.gmtoffset) * 1000).toISOString().slice(0, 10), close: close * later }
    })
    if (rows.length) {
      db.insert(tables.priceHistory).values(rows)
        .onConflictDoUpdate({ target: [tables.priceHistory.isin, tables.priceHistory.date], set: { close: sql`excluded.close` } })
        .run()
    }
  }
}
