import { MarketDataWorkerV2 } from './marketDataWorkerV2'

let worker: MarketDataWorkerV2 | null = null

/** The plugin that starts the updates, the status and the button in the editor all share this one */
export const getMarketDataWorker = () => worker ??= new MarketDataWorkerV2()
