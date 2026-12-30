import { and, eq } from 'drizzle-orm'
import db, { tables } from '../../lib/db'
import { getPersonalAuth } from '../../lib/auth'

// DELETE /api/devices/[id] - Log out one of my devices
export default defineEventHandler(async (event) => {
  const { dbUser } = await getPersonalAuth(event)
  db.delete(tables.devices).where(and(eq(tables.devices.id, getRouterParam(event, 'id')!), eq(tables.devices.userId, dbUser.id))).run()
  return { success: true }
})
