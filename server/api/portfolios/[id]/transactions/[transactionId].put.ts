import { and, eq } from 'drizzle-orm'
import db, { tables } from '../../../../lib/db'
import { getRequiredAuth } from '../../../../lib/auth'
import { parseTransaction } from '../../../../lib/transactionInput'
import { updateCashBalance, updateSecurityHoldings } from '../../../../lib/portfolioCalculations'

// PUT /api/portfolios/[id]/transactions/[transactionId] - Update transaction
export default defineEventHandler(async (event) => {
  const { dbUser } = await getRequiredAuth(event)

  const portfolioId = getRouterParam(event, 'id')
  const transactionId = getRouterParam(event, 'transactionId')
  const body = await readBody(event)

  if (!portfolioId || !transactionId) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Portfolio ID and Transaction ID are required'
    })
  }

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

    // Verify transaction belongs to this portfolio
    const existingTransaction = db.select().from(tables.transactions)
      .where(and(eq(tables.transactions.id, transactionId), eq(tables.transactions.portfolioId, portfolioId)))
      .get()

    if (!existingTransaction) {
      throw createError({
        statusCode: 404,
        statusMessage: 'Transaction not found'
      })
    }

    const { amount: previousAmount, ...previous } = existingTransaction
    // Never save the hidden version of a note over the real one
    if (body.notes === hideAccountNumbers(previous.notes)) body.notes = previous.notes
    const input = parseTransaction({ ...previous, ...body })

    // Keep the broker's exact amount when nothing that affects it was edited
    const sameMoney = (['type', 'quantity', 'price', 'fees'] as const).every(key => input[key] === previous[key])
    if (body.amount === undefined && previousAmount !== null && sameMoney) {
      input.amount = previousAmount
    }

    const transaction = db.update(tables.transactions)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(tables.transactions.id, transactionId))
      .returning()
      .get()

    // Recalculate holdings for the old symbol (if changed) - securities only
    if (existingTransaction.symbol !== transaction.symbol) {
      if (existingTransaction.symbol !== 'CASH') {
        await updateSecurityHoldings(portfolioId, existingTransaction.symbol)
      }
    }

    // Recalculate holdings for the current symbol - securities only
    if (transaction.symbol !== 'CASH') {
      await updateSecurityHoldings(portfolioId, transaction.symbol)
    }

    // Always recalculate cash balance after any transaction
    await updateCashBalance(portfolioId)

    return {
      data: transaction
    }
  } catch (error) {
    if (error && typeof error === 'object' && 'statusCode' in error) {
      throw error
    }
    console.error('Error updating transaction:', error)
    throw createError({
      statusCode: 500,
      statusMessage: 'Failed to update transaction'
    })
  }
})
