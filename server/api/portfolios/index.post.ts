import db, { tables } from '../../lib/db'
import { getRequiredAuth } from '../../lib/auth'

// POST /api/portfolios - Create new portfolio
export default defineEventHandler(async (event) => {

  const body = await readBody(event)

  const { dbUser } = await getRequiredAuth(event)

  // Validate input
  if (!body.name || body.name.trim().length === 0) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Portfolio name is required'
    })
  }

  try {
    const portfolio = db.insert(tables.portfolios)
      .values({
        id: crypto.randomUUID(),
        name: body.name.trim(),
        description: body.description?.trim() || null,
        currency: body.currency || 'NOK',
        userId: dbUser.id, // Use the database user ID
        isDefault: body.isDefault || false,
        athValue: body.athValue || null,
        athDate: body.athDate ? new Date(body.athDate) : null,
        updatedAt: new Date()
      })
      .returning()
      .get()

    return {
      success: true,
      data: portfolio
    }
  } catch (error) {
    throw createError({
      statusCode: 500,
      statusMessage: 'Failed to create portfolio',
      data: error
    })
  }
})
