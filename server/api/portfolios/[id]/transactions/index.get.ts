import { desc, eq, sql } from 'drizzle-orm'
import db, { tables } from '../../../../lib/db'
import { getOptionalAuth } from '../../../../lib/auth'

// GET /api/portfolios/[id]/transactions - Get portfolio transactions
export default defineEventHandler(async (event) => {

  const portfolioId = getRouterParam(event, 'id')!

  try {
    // Verify portfolio exists
    const portfolio = db.select().from(tables.portfolios).where(eq(tables.portfolios.id, portfolioId)).get()

    if (!portfolio) {
      throw createError({
        statusCode: 404,
        statusMessage: 'Portfolio not found'
      })
    }

    const limit = Number(getQuery(event).limit) || -1 // SQLite: no limit
    const transactions = db.select().from(tables.transactions)
      .where(eq(tables.transactions.portfolioId, portfolioId))
      .orderBy(desc(tables.transactions.date), desc(tables.transactions.createdAt), sql`rowid DESC`) // imported rows can share a millisecond
      .limit(limit)
      .all()

    // Anyone can read this list, but only the owner gets the bank account numbers in the notes
    const auth = await getOptionalAuth(event).catch(() => null) // Kinde throws when nobody is logged in
    const isOwner = auth?.dbUser.id === portfolio.userId

    return {
      success: true,
      data: isOwner ? transactions : transactions.map(t => ({ ...t, notes: hideAccountNumbers(t.notes) }))
    }
  } catch (error) {
    // Preserve the original error (e.g., 401 for authentication)
    if (error && typeof error === 'object' && 'statusCode' in error) {
      throw error
    }
    throw createError({
      statusCode: 500,
      statusMessage: 'Failed to fetch transactions'
    })
  }
})
