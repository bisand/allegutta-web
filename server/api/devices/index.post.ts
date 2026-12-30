import db from '../../lib/db'
import { DEVICE_COOKIE, deviceName, startDevice } from '../../lib/devices'

// POST /api/devices - A device that is not logged in asks for a code to show
export default defineEventHandler((event) => {
  const device = startDevice(db, deviceName(getHeader(event, 'user-agent')))
  if (!device) throw createError({ statusCode: 429, statusMessage: 'Too many devices are waiting' })

  setCookie(event, DEVICE_COOKIE, device.token, { httpOnly: true, sameSite: 'lax', secure: !import.meta.dev, path: '/' })
  return { code: device.code, expiresAt: device.expiresAt }
})
