import db from '../../lib/db'
import { DEVICE_COOKIE, findDevice, REMEMBER_SECONDS } from '../../lib/devices'

// GET /api/devices/status - The device asks whether its code has been approved
export default defineEventHandler((event) => {
  const token = getCookie(event, DEVICE_COOKIE)
  const device = token ? findDevice(db, token) : undefined
  if (!token || !device) return 'expired'
  if (!device.userId) return 'waiting'

  // Without maxAge the cookie is gone when the browser closes
  if (device.remember) setCookie(event, DEVICE_COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: !import.meta.dev, path: '/', maxAge: REMEMBER_SECONDS })
  return 'approved'
})
