// Return for each trading day, for the chart on the portfolio page
import { getDevelopments } from '../../../lib/holdings'

export default defineEventHandler(event => getDevelopments(getRouterParam(event, 'id')!))
