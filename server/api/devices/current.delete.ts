import { eq } from 'drizzle-orm'
import db, { tables } from '../../lib/db'
import { DEVICE_COOKIE, findDevice } from '../../lib/devices'

// DELETE /api/devices/current - This device logs itself out
export default defineEventHandler((event) => {
  const token = getCookie(event, DEVICE_COOKIE)
  const device = token ? findDevice(db, token) : undefined
  if (device) db.delete(tables.devices).where(eq(tables.devices.id, device.id)).run()
  deleteCookie(event, DEVICE_COOKIE, { path: '/' })
  return { success: true }
})
