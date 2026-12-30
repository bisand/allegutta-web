import db from '../../lib/db'
import { getPermissions, getPersonalAuth } from '../../lib/auth'
import { approveDevice, findWaitingDevice } from '../../lib/devices'

// POST /api/devices/approve - Log in the device that shows this code, as me
export default defineEventHandler(async (event) => {
  const { dbUser } = await getPersonalAuth(event)
  const body = await readBody(event)

  const device = findWaitingDevice(db, String(body?.code))
  const approved = device && approveDevice(db, device.id, {
    userId: dbUser.id,
    remember: body.remember === true,
    canEdit: body.canEdit === true && (await getPermissions(event)).includes('write:portfolio')
  })
  if (!approved) throw createError({ statusCode: 404, statusMessage: 'Unknown or expired code' })
  return { success: true }
})
