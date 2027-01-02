// Figures for one year that is over, for the year summary page
import { getYearSummary } from '../../../../lib/holdings'

export default defineEventHandler((event) => {
  const summary = getYearSummary(getRouterParam(event, 'id')!, Number(getRouterParam(event, 'year')))
  if (!summary) throw createError({ statusCode: 404, statusMessage: 'No figures for this year' })
  return summary
})
