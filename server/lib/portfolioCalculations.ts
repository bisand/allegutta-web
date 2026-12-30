import { and, asc, eq, ne, notInArray, sql } from 'drizzle-orm'
import db, { tables } from './db'
import { buildLots } from './fifo'

// Calculate and update the cash balance for a portfolio
export async function updateCashBalance(portfolioId: string): Promise<void> {
  console.log(`💰 Recalculating cash balance for portfolio: ${portfolioId}`)

  // Simple sum of all transaction amounts - the amount field already contains the correct cash impact
  const result = db.select({ total: sql<number>`COALESCE(SUM(${tables.transactions.amount}), 0)` })
    .from(tables.transactions)
    .where(eq(tables.transactions.portfolioId, portfolioId))
    .get()

  const cashBalance = result?.total || 0

  console.log(`💰 Calculated cash balance: ${cashBalance.toFixed(2)} NOK`)

  // Update the portfolio's cash balance
  db.update(tables.portfolios)
    .set({ cashBalance, updatedAt: new Date() }) // updatedAt is what open pages poll for changes
    .where(eq(tables.portfolios.id, portfolioId))
    .run()

  console.log(`✅ Updated portfolio cash balance to: ${cashBalance.toFixed(2)} NOK`)
}

// Rebuild the holdings from all transactions. One edit can affect several symbols, e.g. after a name change or merger.
export function updateHoldings(portfolioId: string): void {
  db.transaction((tx) => {
    const transactions = tx.select().from(tables.transactions)
      .where(and(eq(tables.transactions.portfolioId, portfolioId), ne(tables.transactions.symbol, 'CASH')))
      .orderBy(asc(tables.transactions.date), sql`rowid`)
      .all()

    const held: string[] = []
    for (const [symbol, lots] of buildLots(transactions)) {
      const quantity = Math.round(lots.reduce((sum, lot) => sum + lot.quantity, 0) * 1e6) / 1e6
      if (quantity <= 0) continue
      held.push(symbol)

      const avgPrice = lots.reduce((sum, lot) => sum + lot.cost, 0) / quantity
      const { isin, currency } = transactions.find(t => t.symbol === symbol)!
      const values = { quantity, isin, currency, updatedAt: new Date() }

      tx.insert(tables.holdings)
        .values({ id: crypto.randomUUID(), portfolioId, symbol, avgPrice, ...values }) // the id is not derived from the symbol, which can be renamed
        .onConflictDoUpdate({
          target: [tables.holdings.portfolioId, tables.holdings.symbol],
          set: {
            ...values,
            // A manually entered average price wins over the calculated one
            avgPrice: sql`CASE WHEN ${tables.holdings.useManualAvgPrice} AND ${tables.holdings.manualAvgPrice} IS NOT NULL THEN ${tables.holdings.manualAvgPrice} ELSE ${avgPrice} END`
          }
        })
        .run()
    }

    tx.delete(tables.holdings)
      .where(and(eq(tables.holdings.portfolioId, portfolioId), notInArray(tables.holdings.symbol, held)))
      .run()
  })
}
