import { getRequiredAuth } from '~~/server/lib/auth'
import { getMarketDataWorker } from '~~/server/lib/globalMarketDataWorker'

export default defineEventHandler(async (event) => {
  await getRequiredAuth(event)

  try {
    await getMarketDataWorker().updateAllMarketData()
    return { success: true, message: 'Market data update completed for all holdings' }
  } catch (error) {
    console.error('Error in manual market data update:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error)
    }
  }
})
