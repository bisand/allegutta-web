import { and, eq } from 'drizzle-orm'
import db, { tables } from '../../../lib/db'
import { getRequiredAuth } from '../../../lib/auth'

// PUT /api/portfolios/[id] - Update portfolio
export default defineEventHandler(async (event) => {
  const { dbUser } = await getRequiredAuth(event)

  const portfolioId = getRouterParam(event, 'id')
  const body = await readBody(event)

  if (!portfolioId) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Portfolio ID is required'
    })
  }

  // Validate input
  if (!body.name || typeof body.name !== 'string') {
    throw createError({
      statusCode: 400,
      statusMessage: 'Portfolio name is required'
    })
  }

  const shareCounts: unknown = body.shareCounts
  if (shareCounts != null && (typeof shareCounts !== 'object' || !Object.entries(shareCounts).every(([year, count]) => /^\d{4}$/.test(year) && Number.isInteger(count) && count > 0))) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Share counts must be whole numbers by year'
    })
  }

  try {
    // Verify portfolio belongs to user
    const existingPortfolio = db.select().from(tables.portfolios)
      .where(and(eq(tables.portfolios.id, portfolioId), eq(tables.portfolios.userId, dbUser.id)))
      .get()

    if (!existingPortfolio) {
      throw createError({
        statusCode: 404,
        statusMessage: 'Portfolio not found'
      })
    }

    // If setting as default, unset other default portfolios for this user
    if (body.isDefault) {
      db.update(tables.portfolios)
        .set({ isDefault: false })
        .where(and(eq(tables.portfolios.userId, dbUser.id), eq(tables.portfolios.isDefault, true)))
        .run()
    }

    // Update the portfolio
    const updateData: {
      name: string
      description: string | null
      isDefault: boolean
      currency?: string
      updatedAt: Date
      athValue?: number | null
      athDate?: Date | null
      shareCounts?: Record<string, number> | null
    } = {
      name: body.name,
      description: body.description || null,
      isDefault: body.isDefault || false,
      currency: body.currency,
      updatedAt: new Date()
    }

    // Handle ATH fields if provided
    if (body.athValue !== undefined) {
      updateData.athValue = body.athValue
    }
    
    if (body.athDate !== undefined) {
      // Convert string date to Date object if provided, otherwise set to null
      updateData.athDate = body.athDate ? new Date(body.athDate) : null
    }

    if (body.shareCounts !== undefined) updateData.shareCounts = body.shareCounts

    const updatedPortfolio = db.update(tables.portfolios)
      .set(updateData)
      .where(eq(tables.portfolios.id, portfolioId))
      .returning()
      .get()

    return {
      success: true,
      data: updatedPortfolio
    }
  } catch (error) {
    if (error && typeof error === 'object' && 'statusCode' in error) {
      throw error
    }
    console.error('Error updating portfolio:', error)
    throw createError({
      statusCode: 500,
      statusMessage: 'Failed to update portfolio'
    })
  }
})
