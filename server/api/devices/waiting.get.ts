import db from '../../lib/db'
import { getPersonalAuth } from '../../lib/auth'
import { findWaitingDevice } from '../../lib/devices'

// GET /api/devices/waiting?code= - Which device is showing this code
export default defineEventHandler(async (event) => {
  await getPersonalAuth(event)
  const device = findWaitingDevice(db, String(getQuery(event).code))
  if (!device) throw createError({ statusCode: 404, statusMessage: 'Unknown or expired code' })
  return { code: device.code!, name: device.name }
})
