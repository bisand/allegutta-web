import { desc } from 'drizzle-orm'
import db, { tables } from '../../lib/db'

// GET /api/public/portfolios - Get all public portfolios (no auth required)
export default defineEventHandler(async (event) => {

  try {
    const portfolios = db.select({
      id: tables.portfolios.id,
      name: tables.portfolios.name,
      description: tables.portfolios.description,
      isDefault: tables.portfolios.isDefault,
      currency: tables.portfolios.currency,
      cashBalance: tables.portfolios.cashBalance,
      athValue: tables.portfolios.athValue,
      athDate: tables.portfolios.athDate,
      createdAt: tables.portfolios.createdAt,
      updatedAt: tables.portfolios.updatedAt
      // Don't include userId for privacy
    }).from(tables.portfolios)
      .orderBy(desc(tables.portfolios.isDefault))
      .all()

    return {
      success: true,
      data: portfolios
    }
  } catch (error) {
    console.error('Failed to fetch public portfolios:', error)
    throw createError({
      statusCode: 500,
      statusMessage: 'Failed to fetch portfolios'
    })
  }
})
