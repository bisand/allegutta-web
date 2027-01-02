import { getMarketDataWorker } from '../../lib/globalMarketDataWorker'

// GET /api/market-data/status - active, failing (running, but the last update got no prices) or stopped
export default defineEventHandler(() => getMarketDataWorker().getStatus())
