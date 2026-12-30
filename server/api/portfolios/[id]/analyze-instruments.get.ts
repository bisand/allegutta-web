import { getRequiredAuth } from '../../../lib/auth'
import { detectInstrumentRelationships, findRelatedInstruments } from '../../../lib/instrumentRelationships'
import { and, eq } from 'drizzle-orm'
import db, { tables } from '../../../lib/db'

export default defineEventHandler(async (event) => {
  try {
    const auth = await getRequiredAuth(event)
    const portfolioId = getRouterParam(event, 'id')!
    
    // Verify portfolio ownership
    const portfolio = db.select().from(tables.portfolios)
      .where(and(eq(tables.portfolios.id, portfolioId), eq(tables.portfolios.userId, auth.dbUser.id)))
      .get()

    if (!portfolio) {
      throw createError({
        statusCode: 404,
        statusMessage: 'Portfolio not found'
      })
    }

    // Auto-detect instrument relationships
    const detectionResult = await detectInstrumentRelationships(portfolioId)
    
    // Get all symbols in the portfolio
    const symbols = db.selectDistinct({ symbol: tables.transactions.symbol }).from(tables.transactions)
      .where(eq(tables.transactions.portfolioId, portfolioId))
      .all()
    
    // Find known relationships for existing symbols
    const knownRelationships = []
    const symbolsWithRelationships = []
    
    for (const symbolRecord of symbols) {
      const symbol = symbolRecord.symbol
      if (symbol === 'CASH') continue
      
      const related = await findRelatedInstruments(portfolioId, symbol)
      if (related.length > 1) {
        knownRelationships.push({
          primarySymbol: symbol,
          relatedSymbols: related,
          shouldCombine: true
        })
        symbolsWithRelationships.push(...related)
      }
    }
    
    // Get current holdings before any recalculation
    const currentHoldings = db.select().from(tables.holdings).where(eq(tables.holdings.portfolioId, portfolioId)).all()
    
    return {
      success: true,
      portfolio: {
        id: portfolioId,
        name: portfolio.name
      },
      analysis: {
        totalSymbols: symbols.length,
        knownRelationships,
        detectedRelationships: detectionResult.detectedRelationships,
        suggestions: detectionResult.suggestions,
        currentHoldings: currentHoldings.map(h => ({
          symbol: h.symbol,
          quantity: h.quantity,
          avgPrice: h.avgPrice,
          totalValue: h.quantity * h.avgPrice,
          currency: h.currency
        }))
      },
      recommendations: [
        ...detectionResult.suggestions,
        ...(knownRelationships.length > 0 ? [
          `Found ${knownRelationships.length} known instrument relationships that will be automatically combined`
        ] : []),
        ...(detectionResult.detectedRelationships.length > 0 ? [
          `Detected ${detectionResult.detectedRelationships.length} potential relationships that may need manual configuration`
        ] : [])
      ]
    }

  } catch (error) {
    console.error('Error analyzing instrument relationships:', error)
    throw createError({
      statusCode: 500,
      statusMessage: 'Failed to analyze instrument relationships'
    })
  }
})
