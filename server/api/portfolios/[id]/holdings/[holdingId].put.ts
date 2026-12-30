import { and, eq, ne } from 'drizzle-orm'
import db, { isUniqueViolation, tables } from '../../../../lib/db'
import { getRequiredAuth } from '../../../../lib/auth'
import { z } from 'zod'

// PUT /api/portfolios/[id]/holdings/[holdingId] - Update a portfolio holding
export default defineEventHandler(async (event) => {
  const portfolioId = getRouterParam(event, 'id')!
  const holdingId = getRouterParam(event, 'holdingId')!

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
    const portfolio = db.select().from(tables.portfolios)
      .where(and(eq(tables.portfolios.id, portfolioId), eq(tables.portfolios.userId, dbUser.id)))
      .get()

    if (!portfolio) {
      throw createError({
        statusCode: 404,
        statusMessage: 'Portfolio not found'
      })
    }

    // Verify holding exists and belongs to the portfolio
    const existingHolding = db.select().from(tables.holdings)
      .where(and(eq(tables.holdings.id, holdingId), eq(tables.holdings.portfolioId, portfolioId)))
      .get()

    if (!existingHolding) {
      throw createError({
        statusCode: 404,
        statusMessage: 'Holding not found'
      })
    }

    // Check if there's already a holding with the new symbol (if symbol is changing)
    if (validatedData.symbol !== existingHolding.symbol) {
      const conflictingHolding = db.select().from(tables.holdings)
        .where(and(eq(tables.holdings.portfolioId, portfolioId), eq(tables.holdings.symbol, validatedData.symbol), ne(tables.holdings.id, holdingId)))
        .get()

      if (conflictingHolding) {
        throw createError({
          statusCode: 409,
          statusMessage: 'A holding with this symbol already exists in the portfolio'
        })
      }
    }

    const { symbol, isin, currency } = validatedData
    const updatedHolding = db.transaction((tx) => {
      // Holdings are rebuilt from transactions, so an edit that skips them is lost at the next recalculation
      if (symbol !== existingHolding.symbol || isin !== existingHolding.isin) {
        tx.update(tables.transactions)
          .set({ symbol, isin, updatedAt: new Date() })
          .where(and(eq(tables.transactions.portfolioId, portfolioId), eq(tables.transactions.symbol, existingHolding.symbol)))
          .run()
      }

      // Move the price record to the new ISIN unless that ISIN already has one
      if (isin && existingHolding.isin && isin !== existingHolding.isin && !tx.select().from(tables.marketData).where(eq(tables.marketData.isin, isin)).get()) {
        tx.update(tables.marketData).set({ isin, symbol }).where(eq(tables.marketData.isin, existingHolding.isin)).run()
      }

      return tx.update(tables.holdings)
        .set({ symbol, isin, currency, updatedAt: new Date() })
        .where(eq(tables.holdings.id, holdingId))
        .returning()
        .get()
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

    if (isUniqueViolation(error)) {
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
