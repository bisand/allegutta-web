import prisma from '../../../../lib/prisma'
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

    const isCash = input.symbol === 'CASH'

    // Reuse the ISIN we already know for this symbol
    if (!input.isin && !isCash) {
      const known = await prisma.market_data.findFirst({ where: { symbol: input.symbol } })
        ?? await prisma.transactions.findFirst({ where: { portfolioId, symbol: input.symbol, isin: { not: null } }, orderBy: { date: 'desc' } })
      input.isin = known?.isin ?? null
    }

    if (!input.isin && !isCash) {
      throw createError({
        statusCode: 400,
        statusMessage: 'ISIN is required for securities transactions'
      })
    }

    const transaction = await prisma.transactions.create({
      data: {
        ...input,
        id: `txn-${portfolioId}-${crypto.randomUUID()}`,
        portfolioId,
        currency: portfolio.currency,
        updatedAt: new Date()
      }
    })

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
