import prisma from '../../../../lib/prisma'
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
    const portfolio = await prisma.portfolios.findFirst({
      where: {
        id: portfolioId,
        userId: dbUser.id // Use database user ID
      }
    })

    if (!portfolio) {
      throw createError({
        statusCode: 404,
        statusMessage: 'Portfolio not found'
      })
    }

    // Verify transaction belongs to this portfolio
    const existingTransaction = await prisma.transactions.findFirst({
      where: {
        id: transactionId,
        portfolioId: portfolioId
      }
    })

    if (!existingTransaction) {
      throw createError({
        statusCode: 404,
        statusMessage: 'Transaction not found'
      })
    }

    const { amount: previousAmount, ...previous } = existingTransaction
    const input = parseTransaction({ ...previous, ...body })

    // Keep the broker's exact amount when nothing that affects it was edited
    const sameMoney = (['type', 'quantity', 'price', 'fees'] as const).every(key => input[key] === previous[key])
    if (body.amount === undefined && previousAmount !== null && sameMoney) {
      input.amount = previousAmount
    }

    const transaction = await prisma.transactions.update({
      where: {
        id: transactionId
      },
      data: { ...input, updatedAt: new Date() }
    })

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
