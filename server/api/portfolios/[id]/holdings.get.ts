import { eq } from 'drizzle-orm'
import db, { tables } from '../../../lib/db'
import { getHoldingsWithMarketData } from '../../../lib/holdings'

// GET /api/portfolios/[id]/holdings - Get portfolio holdings
export default defineEventHandler(async (event) => {

  const portfolioId = getRouterParam(event, 'id')!

  try {
    // Verify portfolio exists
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
      data: {
        portfolio: {
          id: portfolio.id,
          name: portfolio.name,
          cashBalance: portfolio.cashBalance || 0
        },
        holdings
      }
    }
  } catch (error) {
    // Preserve the original error (e.g., 401 for authentication)
    if (error && typeof error === 'object' && 'statusCode' in error) {
      throw error
    }
    throw createError({
      statusCode: 500,
      statusMessage: 'Failed to fetch holdings'
    })
  }
})
