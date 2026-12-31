/**
 * Enhanced portfolio endpoint with ATH tracking and daily changes
 */

import { eq } from 'drizzle-orm'
import db, { tables } from '../../../lib/db'
import { updatePortfolioAth } from '../../../lib/athTracker'
import { getPortfolioSummary, getReturns } from '../../../lib/holdings'

export default defineEventHandler(async (event) => {
  try {
    const portfolioId = getRouterParam(event, 'id')

    if (!portfolioId) {
      throw createError({
        statusCode: 400,
        statusMessage: 'Portfolio ID is required'
      })
    }

    // Get portfolio with ATH data and cash balance
    const portfolio = db.select().from(tables.portfolios).where(eq(tables.portfolios.id, portfolioId)).get()

    if (!portfolio) {
      throw createError({
        statusCode: 404,
        statusMessage: 'Portfolio not found'
      })
    }

    const { holdings, summary } = await getPortfolioSummary(portfolioId, portfolio.cashBalance)
    // Update ATH if current value exceeds previous high
    const athData = await updatePortfolioAth(portfolioId, summary.totalValue)

    // When the shares last traded, not when the prices were fetched
    const lastTradeTime = holdings.reduce<Date | null>(
      (latest, h) => h.regularMarketTime && (!latest || h.regularMarketTime > latest) ? h.regularMarketTime : latest, null
    )

    // Enhanced portfolio data
    const enhancedData = {
      id: portfolio.id,
      name: portfolio.name,
      description: portfolio.description,
      currency: portfolio.currency,
      holdings,

      // ATH tracking
      athValue: athData.athValue,
      athDate: athData.athDate,

      ...summary,
      returns: getReturns(portfolioId, summary),

      // Last updated
      lastUpdated: portfolio.updatedAt,
      lastTradeTime
    }

    return enhancedData

  } catch (error) {
    if (error && typeof error === 'object' && 'statusCode' in error) {
      throw error
    }
    console.error('Error fetching enhanced portfolio data:', error)
    throw createError({
      statusCode: 500,
      statusMessage: 'Failed to fetch enhanced portfolio data'
    })
  }
})
