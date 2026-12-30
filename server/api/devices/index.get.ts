import db from '../../lib/db'
import { getPersonalAuth } from '../../lib/auth'
import { listDevices } from '../../lib/devices'

// GET /api/devices - The devices I have logged in
export default defineEventHandler(async (event) => {
  const { dbUser } = await getPersonalAuth(event)
  return listDevices(db, dbUser.id)
})
