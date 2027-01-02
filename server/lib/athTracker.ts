/**
 * All-Time High (ATH) Tracking Service
 * Manages portfolio ATH values and history
 */

import { eq } from 'drizzle-orm'
import db, { tables } from './db'

export interface AthData {
  athValue: number | null
  athDate: Date | null
  isNewAth: boolean
  previousAth?: {
    value: number
    date: Date
  }
}

/**
 * Updates ATH for a portfolio if current total value exceeds previous ATH
 */
export async function updatePortfolioAth(portfolioId: string, currentTotalValue: number): Promise<AthData> {
  try {
    // Get current portfolio with ATH data
    const portfolio = db.select({ athValue: tables.portfolios.athValue, athDate: tables.portfolios.athDate }).from(tables.portfolios)
      .where(eq(tables.portfolios.id, portfolioId))
      .get()

    if (!portfolio) {
      throw new Error(`Portfolio ${portfolioId} not found`)
    }

    const currentAth = portfolio.athValue
    const currentAthDate = portfolio.athDate

    // Check if this is a new ATH
    const isNewAth = !currentAth || currentTotalValue > currentAth

    if (isNewAth) {
      // Store previous ATH in history if it exists
      if (currentAth && currentAthDate) {
        db.insert(tables.athHistory)
          .values({
            id: crypto.randomUUID(),
            portfolioId,
            athValue: currentAth,
            athDate: currentAthDate,
            newAthValue: currentTotalValue
          })
          .run()
      }

      // Update portfolio with new ATH
      db.update(tables.portfolios)
        .set({ athValue: currentTotalValue, athDate: new Date() })
        .where(eq(tables.portfolios.id, portfolioId))
        .run()

      console.log(`🎉 New ATH for portfolio ${portfolioId}: ${currentTotalValue.toFixed(0)} NOK`)

      return {
        athValue: currentTotalValue,
        athDate: new Date(),
        isNewAth: true,
        previousAth: currentAth && currentAthDate ? {
          value: currentAth,
          date: currentAthDate
        } : undefined
      }
    }

    return {
      athValue: currentAth,
      athDate: currentAthDate,
      isNewAth: false
    }
  } catch (error) {
    console.error('Error updating portfolio ATH:', error)
    throw error
  }
}
