// API endpoint to check if portfolio data has changed
import { defineEventHandler, getRouterParam } from 'h3'
import { eq } from 'drizzle-orm'
import db, { tables } from '../../../lib/db'
import { getHoldingsWithMarketData } from '../../../lib/holdings'

export default defineEventHandler(async (event) => {
  try {
    const portfolioId = getRouterParam(event, 'id')
    if (!portfolioId) {
      throw createError({
        statusCode: 400,
        statusMessage: 'Portfolio ID is required'
      })
    }

    // Get the portfolio to ensure it exists
    const portfolio = db.select().from(tables.portfolios).where(eq(tables.portfolios.id, portfolioId)).get()

    if (!portfolio) {
      throw createError({
        statusCode: 404,
        statusMessage: 'Portfolio not found'
      })
    }

    const holdings = await getHoldingsWithMarketData(portfolioId)
    const lastChange = new Date(Math.max(
      portfolio.updatedAt.getTime(),
      ...holdings.map(h => h.regularMarketTime?.getTime() ?? 0)
    )).toISOString()

    return {
      lastChange,
      timestamp: Date.now()
    }
  } catch (error) {
    if (error && typeof error === 'object' && 'statusCode' in error) {
      throw error
    }
    console.error('Error checking portfolio changes:', error)
    throw createError({
      statusCode: 500,
      statusMessage: 'Failed to check portfolio changes'
    })
  }
})
