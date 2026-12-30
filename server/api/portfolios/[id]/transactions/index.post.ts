import { and, desc, eq, isNotNull } from 'drizzle-orm'
import db, { tables } from '../../../../lib/db'
import { getRequiredAuth } from '../../../../lib/auth'
import { parseTransaction } from '../../../../lib/transactionInput'
import { updateCashBalance, updateSecurityHoldings } from '../../../../lib/portfolioCalculations'

// POST /api/portfolios/[id]/transactions - Add new transaction
export default defineEventHandler(async (event) => {

  const { dbUser } = await getRequiredAuth(event)

  const portfolioId = getRouterParam(event, 'id')
  const body = await readBody(event)

  if (!portfolioId) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Portfolio ID is required'
    })
  }

  const input = parseTransaction(body)

  try {
    // Verify portfolio belongs to user
    const portfolio = db.select().from(tables.portfolios)
      .where(and(eq(tables.portfolios.id, portfolioId), eq(tables.portfolios.userId, dbUser.id)))
      .get()

    if (!portfolio) {
      throw createError({
        statusCode: 404,
        statusMessage: 'Portfolio not found'
      })
    }

    const isCash = input.symbol === 'CASH'

    // Reuse the ISIN we already know for this symbol
    if (!input.isin && !isCash) {
      const known = db.select().from(tables.marketData).where(eq(tables.marketData.symbol, input.symbol)).get()
        ?? db.select().from(tables.transactions)
          .where(and(eq(tables.transactions.portfolioId, portfolioId), eq(tables.transactions.symbol, input.symbol), isNotNull(tables.transactions.isin)))
          .orderBy(desc(tables.transactions.date))
          .get()
      input.isin = known?.isin ?? null
    }

    if (!input.isin && !isCash) {
      throw createError({
        statusCode: 400,
        statusMessage: 'ISIN is required for securities transactions'
      })
    }

    const transaction = db.insert(tables.transactions)
      .values({
        ...input,
        id: `txn-${portfolioId}-${crypto.randomUUID()}`,
        portfolioId,
        currency: portfolio.currency,
        updatedAt: new Date()
      })
      .returning()
      .get()

    // Update holdings for the transaction symbol (securities only)
    if (!isCash) {
      await updateSecurityHoldings(portfolioId, input.symbol)
    }
    
    // Always recalculate cash balance after any transaction
    await updateCashBalance(portfolioId)

    return {
      success: true,
      data: transaction
    }
  } catch (error) {
    if (error && typeof error === 'object' && 'statusCode' in error) {
      throw error
    }
    console.error('Error creating transaction:', error)
    throw createError({
      statusCode: 500,
      statusMessage: 'Failed to create transaction'
    })
  }
})
