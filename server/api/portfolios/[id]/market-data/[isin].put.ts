import { and, eq } from 'drizzle-orm'
import db, { isUniqueViolation, tables } from '../../../../lib/db'
import { getRequiredAuth } from '../../../../lib/auth'
import { z } from 'zod'

// PUT /api/portfolios/[id]/market-data/[isin] - Update market data for a security
export default defineEventHandler(async (event) => {
  const portfolioId = getRouterParam(event, 'id')
  const isin = getRouterParam(event, 'isin')

  if (!isin || !portfolioId) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Portfolio ID and ISIN are required'
    })
  }

  const { dbUser } = await getRequiredAuth(event)

  // Validation schema
  const updateMarketDataSchema = z.object({
    symbol: z.string().trim().min(1).max(50),
    symbolYahoo: z.string().min(1).max(20).trim().optional().nullable(),
    longName: z.string().optional().nullable(),
    shortName: z.string().optional().nullable(),
    exchange: z.string().optional().nullable()
  })

  try {
    const body = await readBody(event)
    const validatedData = updateMarketDataSchema.parse(body)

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

    // Check if market data exists for this ISIN
    const existingMarketData = db.select().from(tables.marketData).where(eq(tables.marketData.isin, isin)).get()

    if (!existingMarketData) {
      // Create new market data entry
      const newMarketData = db.insert(tables.marketData)
        .values({
          isin,
          symbol: validatedData.symbol,
          symbolYahoo: validatedData.symbolYahoo,
          longName: validatedData.longName,
          shortName: validatedData.shortName,
          exchange: validatedData.exchange,
          updatedAt: new Date()
        })
        .returning()
        .get()

      return {
        success: true,
        marketData: newMarketData,
        created: true
      }
    } else {
      // Update existing market data
      const updatedMarketData = db.update(tables.marketData)
        .set({
          symbol: validatedData.symbol,
          symbolYahoo: validatedData.symbolYahoo,
          longName: validatedData.longName,
          shortName: validatedData.shortName,
          exchange: validatedData.exchange,
          updatedAt: new Date()
        })
        .where(eq(tables.marketData.isin, isin))
        .returning()
        .get()

      return {
        success: true,
        marketData: updatedMarketData,
        created: false
      }
    }

  } catch (error) {
    console.error('Error updating market data:', error)

    if (error && typeof error === 'object' && 'statusCode' in error) {
      throw error
    }

    if (isUniqueViolation(error)) {
      throw createError({
        statusCode: 409,
        statusMessage: 'Market data with this ISIN already exists'
      })
    }

    throw createError({
      statusCode: 500,
      statusMessage: 'Failed to update market data'
    })
  }
})
