import { defineEventHandler, readBody } from 'h3'
import { getRequiredAuth } from '~~/server/lib/auth'
import { MarketDataWorkerV2 } from '~~/server/lib/marketDataWorkerV2'

export default defineEventHandler(async (event) => {
  await getRequiredAuth(event)

  try {
    const body = await readBody(event)
    const portfolioId = body?.portfolioId

    const worker = new MarketDataWorkerV2()

    if (portfolioId) {
      console.log(`Manually triggering market data update for portfolio: ${portfolioId}`)
      await worker.updateAllMarketData()

      return {
        success: true,
        message: `Market data update completed for portfolio ${portfolioId}`
      }
    } else {
      console.log('Manually triggering market data update for all holdings')
      await worker.updateAllMarketData()

      return {
        success: true,
        message: 'Market data update completed for all holdings'
      }
    }
  } catch (error) {
    console.error('Error in manual market data update:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error)
    }
  }
})
