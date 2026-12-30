/**
 * Enhanced portfolio endpoint with ATH tracking and daily changes
 */

import prisma from '../../../lib/prisma'
import { updatePortfolioAth } from '../../../lib/athTracker'
import { getPortfolioSummary } from '../../../lib/holdings'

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
    const portfolio = await prisma.portfolios.findUnique({
      where: { id: portfolioId },
      select: {
        id: true,
        name: true,
        description: true,
        currency: true,
        updatedAt: true,
        athValue: true,
        athDate: true,
        cashBalance: true
      }
    })

    if (!portfolio) {
      throw createError({
        statusCode: 404,
        statusMessage: 'Portfolio not found'
      })
    }

    const { holdings, summary } = await getPortfolioSummary(portfolioId, portfolio.cashBalance)
    const currentTotalValue = summary.totalValue

    let athDrawdown = 0
    let daysSinceAth = null
    let isAtAth = false

    // Update ATH if current value exceeds previous high
    const athData = await updatePortfolioAth(portfolioId, currentTotalValue)

    // Use updated ATH data
    const athValue = athData.athValue
    const athDate = athData.athDate

    if (athValue && athDate) {
      athDrawdown = ((athValue - currentTotalValue) / athValue) * 100
      daysSinceAth = Math.floor((Date.now() - athDate.getTime()) / (1000 * 60 * 60 * 24))
      isAtAth = Math.abs(athDrawdown) < 0.1 // Within 0.1%
    }

    // Get most recent market data update
    const marketDataLastUpdated = holdings.reduce<Date | null>(
      (latest, h) => h.lastUpdated && (!latest || h.lastUpdated > latest) ? h.lastUpdated : latest, null
    ) ?? portfolio.updatedAt

    // Enhanced portfolio data
    const enhancedData = {
      id: portfolio.id,
      name: portfolio.name,
      description: portfolio.description,
      currency: portfolio.currency,
      holdings,

      // ATH tracking
      athValue: athValue,
      athDate: athDate,
      athDrawdown,
      daysSinceAth,
      isAtAth,

      ...summary,

      // Last updated
      lastUpdated: portfolio.updatedAt,
      marketDataLastUpdated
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
