import prisma from '../../../../lib/prisma'
import { getRequiredAuth } from '../../../../lib/auth'
import { z } from 'zod'

// PUT /api/portfolios/[id]/holdings/[holdingId] - Update a portfolio holding
export default defineEventHandler(async (event) => {
  const portfolioId = getRouterParam(event, 'id')
  const holdingId = getRouterParam(event, 'holdingId')

  const { dbUser } = await getRequiredAuth(event)

  // Validation schema
  const updateHoldingSchema = z.object({
    symbol: z.string().trim().min(1).max(50).toUpperCase(),
    isin: z.string().length(12).optional().nullable().transform(val => val?.toUpperCase() || null),
    instrumentName: z.string().optional().nullable(),
    currency: z.string().length(3).default('NOK')
  })

  try {
    const body = await readBody(event)
    const validatedData = updateHoldingSchema.parse(body)

    // Verify portfolio belongs to user
    const portfolio = await prisma.portfolios.findFirst({
      where: {
        id: portfolioId,
        userId: dbUser.id
      }
    })

    if (!portfolio) {
      throw createError({
        statusCode: 404,
        statusMessage: 'Portfolio not found'
      })
    }

    // Verify holding exists and belongs to the portfolio
    const existingHolding = await prisma.holdings.findFirst({
      where: {
        id: holdingId,
        portfolioId: portfolioId
      }
    })

    if (!existingHolding) {
      throw createError({
        statusCode: 404,
        statusMessage: 'Holding not found'
      })
    }

    // Check if there's already a holding with the new symbol (if symbol is changing)
    if (validatedData.symbol !== existingHolding.symbol) {
      const conflictingHolding = await prisma.holdings.findFirst({
        where: {
          portfolioId: portfolioId,
          symbol: validatedData.symbol,
          id: { not: holdingId }
        }
      })

      if (conflictingHolding) {
        throw createError({
          statusCode: 409,
          statusMessage: 'A holding with this symbol already exists in the portfolio'
        })
      }
    }

    const { symbol, isin, currency } = validatedData
    const updatedHolding = await prisma.$transaction(async (tx) => {
      // Holdings are rebuilt from transactions, so an edit that skips them is lost at the next recalculation
      if (symbol !== existingHolding.symbol || isin !== existingHolding.isin) {
        await tx.transactions.updateMany({
          where: { portfolioId, symbol: existingHolding.symbol },
          data: { symbol, isin, updatedAt: new Date() }
        })
      }

      // Move the price record to the new ISIN unless that ISIN already has one
      if (isin && existingHolding.isin && isin !== existingHolding.isin && !await tx.market_data.findUnique({ where: { isin } })) {
        await tx.market_data.updateMany({ where: { isin: existingHolding.isin }, data: { isin, symbol } })
      }

      return tx.holdings.update({
        where: { id: holdingId },
        data: { symbol, isin, currency, updatedAt: new Date() }
      })
    })

    return {
      success: true,
      holding: updatedHolding
    }

  } catch (error) {
    console.error('Error updating holding:', error)

    if (error && typeof error === 'object' && 'statusCode' in error) {
      throw error
    }

    if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002') {
      throw createError({
        statusCode: 409,
        statusMessage: 'A holding with this symbol already exists'
      })
    }

    throw createError({
      statusCode: 500,
      statusMessage: 'Failed to update holding'
    })
  }
})
