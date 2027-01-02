import { desc, eq } from 'drizzle-orm'
import db, { tables } from '../../lib/db'
import { getRequiredAuth } from '../../lib/auth'

// GET /api/portfolios - Get portfolios for authenticated user
export default defineEventHandler(async (event) => {

  const { dbUser } = await getRequiredAuth(event)

  try {
    // Return only portfolios that belong to the authenticated user
    const portfolios = db.select({
      id: tables.portfolios.id,
      name: tables.portfolios.name,
      description: tables.portfolios.description,
      isDefault: tables.portfolios.isDefault,
      currency: tables.portfolios.currency,
      cashBalance: tables.portfolios.cashBalance,
      athValue: tables.portfolios.athValue,
      athDate: tables.portfolios.athDate,
      shareCounts: tables.portfolios.shareCounts,
      createdAt: tables.portfolios.createdAt,
      updatedAt: tables.portfolios.updatedAt
      // Don't include userId for privacy
    }).from(tables.portfolios)
      .where(eq(tables.portfolios.userId, dbUser.id))
      .orderBy(desc(tables.portfolios.isDefault))
      .all()

    return {
      success: true,
      data: portfolios,
      isAuthenticated: true
    }
  } catch (error) {
    console.error('Failed to fetch portfolios:', error)
    throw createError({
      statusCode: 500,
      statusMessage: 'Failed to fetch portfolios'
    })
  }
})
