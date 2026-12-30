import { and, eq } from 'drizzle-orm'
import db, { tables } from '../../../lib/db'
import { getRequiredAuth } from '../../../lib/auth'

// DELETE /api/portfolios/[id] - Delete portfolio
export default defineEventHandler(async (event) => {
  const { dbUser } = await getRequiredAuth(event)

  const portfolioId = getRouterParam(event, 'id')

  if (!portfolioId) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Portfolio ID is required'
    })
  }

  try {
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

    // Prevent deletion of default portfolio
    if (portfolio.isDefault) {
      throw createError({
        statusCode: 400,
        statusMessage: 'Cannot delete default portfolio'
      })
    }

    // Delete the portfolio (this will cascade delete transactions and holdings)
    db.delete(tables.portfolios).where(eq(tables.portfolios.id, portfolioId)).run()

    return { success: true }
  } catch (error) {
    if (error && typeof error === 'object' && 'statusCode' in error) {
      throw error
    }
    console.error('Error deleting portfolio:', error)
    throw createError({
      statusCode: 500,
      statusMessage: 'Failed to delete portfolio'
    })
  }
})
