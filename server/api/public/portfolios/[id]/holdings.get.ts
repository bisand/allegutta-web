import { eq } from 'drizzle-orm'
import db, { tables } from '../../../../lib/db'
import { getHoldingsWithMarketData } from '../../../../lib/holdings'

// GET /api/public/portfolios/[id]/holdings - Get public portfolio holdings
export default defineEventHandler(async (event) => {

  const portfolioId = getRouterParam(event, 'id')!

  try {
    // Verify portfolio exists (no auth required for public portfolios)
    const portfolio = db.select().from(tables.portfolios).where(eq(tables.portfolios.id, portfolioId)).get()

    if (!portfolio) {
      throw createError({
        statusCode: 404,
        statusMessage: 'Portfolio not found'
      })
    }

    const holdings = await getHoldingsWithMarketData(portfolio.id)

    return {
      success: true,
      data: holdings
    }
  } catch (error) {
    if (error && typeof error === 'object' && 'statusCode' in error) {
      throw error
    }
    throw createError({
      statusCode: 500,
      statusMessage: 'Internal server error'
    })
  }
})
