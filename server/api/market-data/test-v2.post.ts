import { MarketDataWorkerV2 } from '~~/server/lib/marketDataWorkerV2'
import prisma from '~~/server/lib/prisma'

export default defineEventHandler(async (_event) => {
  try {
    const worker = new MarketDataWorkerV2(prisma)

    console.log('Testing new MarketData structure...')
    await worker.updateAllMarketData()

    return {
      success: true,
      message: 'Market data update completed with new structure'
    }
  } catch (error) {
    console.error('Error in market data update:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error)
    }
  }
})
