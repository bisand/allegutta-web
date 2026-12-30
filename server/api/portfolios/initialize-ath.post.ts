/**
 * ATH Initialization API endpoint
 */

import { getRequiredAuth } from '../../lib/auth'

export default defineEventHandler(async (event) => {
  await getRequiredAuth(event)

  try {
    const { initializeAthForExistingPortfolios } = await import('../../lib/athTracker')

    await initializeAthForExistingPortfolios()

    return {
      success: true,
      message: 'ATH initialization completed for existing portfolios'
    }
  } catch (error) {
    console.error('Error initializing ATH:', error)
    throw createError({
      statusCode: 500,
      statusMessage: 'Failed to initialize ATH values'
    })
  }
})
