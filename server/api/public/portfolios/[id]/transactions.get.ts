import { desc, eq } from 'drizzle-orm'
import db, { tables } from '../../../../lib/db'

// GET /api/public/portfolios/[id]/transactions - Get public portfolio transactions
export default defineEventHandler(async (event) => {

  const portfolioId = getRouterParam(event, 'id')!

  try {
    // Verify portfolio exists (no auth required for public portfolios)
    const portfolio = db.select().from(tables.portfolios).where(eq(tables.portfolios.id, portfolioId)).get()

    if (!portfolio) {
      throw createError({
        statusCode: 404,
        statusMessage: 'Portfolio not found'
      })
    }

    const transactions = db.select().from(tables.transactions)
      .where(eq(tables.transactions.portfolioId, portfolioId))
      .orderBy(desc(tables.transactions.date))
      .all()

    return {
      success: true,
      data: transactions
    }
  } catch (error) {
    if (error && typeof error === 'object' && 'statusCode' in error) {
      throw error
    }
    throw createError({
      statusCode: 500,
      statusMessage: 'Internal server error'
    })
  }
})
