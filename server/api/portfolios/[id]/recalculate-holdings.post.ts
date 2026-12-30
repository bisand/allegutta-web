import { and, asc, eq, ne } from 'drizzle-orm'
import db, { tables } from '../../../lib/db'
import { getRequiredAuth } from '../../../lib/auth'
import { updateCashBalance, updateSecurityHoldings } from '../../../lib/portfolioCalculations'
import { updatePortfolioAth } from '../../../lib/athTracker'
import { getPortfolioSummary } from '../../../lib/holdings'

export default defineEventHandler(async (event) => {
  const { dbUser } = await getRequiredAuth(event)

  try {
    // Get portfolio ID from URL
    const portfolioId = getRouterParam(event, 'id')

    if (!portfolioId) {
      throw createError({
        statusCode: 400,
        statusMessage: 'Portfolio ID is required'
      })
    }

    // Verify portfolio belongs to user
    const owned = db.select().from(tables.portfolios)
      .where(and(eq(tables.portfolios.id, portfolioId), eq(tables.portfolios.userId, dbUser.id)))
      .get()

    if (!owned) {
      throw createError({
        statusCode: 404,
        statusMessage: 'Portfolio not found'
      })
    }

    console.log(`🔧 Forcing recalculation of holdings and cash for portfolio: ${portfolioId}`)

    // First, update the cash balance for the portfolio
    await updateCashBalance(portfolioId)

    // Get all unique symbols in the portfolio (excluding cash symbols)
    const uniqueSymbols = db.selectDistinct({ symbol: tables.transactions.symbol }).from(tables.transactions)
      .where(and(eq(tables.transactions.portfolioId, portfolioId), ne(tables.transactions.symbol, 'CASH')))
      .all()

    console.log(`📊 Found ${uniqueSymbols.length} unique securities to recalculate`)

    // Recalculate holdings for each security (no cash symbols)
    for (const { symbol } of uniqueSymbols) {
      console.log(`🔄 Recalculating holdings for: ${symbol}`)
      await updateSecurityHoldings(portfolioId, symbol)
    }

    // Get the updated portfolio with cash balance
    const portfolio = db.select().from(tables.portfolios).where(eq(tables.portfolios.id, portfolioId)).get()

    // Get all updated holdings
    const allHoldings = db.select().from(tables.holdings)
      .where(eq(tables.holdings.portfolioId, portfolioId))
      .orderBy(asc(tables.holdings.symbol))
      .all()

    const { summary } = await getPortfolioSummary(portfolioId, portfolio?.cashBalance || 0)
    const currentTotalValue = summary.totalValue

    // Update ATH if current value exceeds previous high
    const athData = await updatePortfolioAth(portfolioId, currentTotalValue)

    console.log(`💰 Portfolio ${portfolioId} current value: ${currentTotalValue.toFixed(0)} NOK${athData.isNewAth ? ' (New ATH!)' : ''}`)

    return {
      success: true,
      message: 'Holdings and cash balance recalculated successfully',
      portfolioId,
      symbolsProcessed: uniqueSymbols.length,
      cashBalance: portfolio?.cashBalance || 0,
      holdings: allHoldings.map((h) => ({
        symbol: h.symbol,
        quantity: h.quantity,
        avgPrice: h.avgPrice,
        updatedAt: h.updatedAt
      }))
    }

  } catch (error) {
    if (error && typeof error === 'object' && 'statusCode' in error) {
      throw error
    }
    console.error('Holdings recalculation error:', error)
    throw createError({
      statusCode: 500,
      statusMessage: 'Failed to recalculate holdings'
    })
  }
})
