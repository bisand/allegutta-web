import { eq } from 'drizzle-orm'
import db, { tables } from './db'
import { DEVICE_COOKIE, findDevice } from './devices'
import type { H3Event } from 'h3'

const withProfile = (dbUser: typeof tables.users.$inferSelect) => ({
  kindeUser: {
    id: dbUser.kindeId,
    email: dbUser.email,
    given_name: dbUser.firstName,
    family_name: dbUser.lastName,
    picture: dbUser.picture
  },
  dbUser
})

/** The login of a car display, public computer etc. that was approved from another device */
export function getDevice(event: H3Event) {
  const token = getCookie(event, DEVICE_COOKIE)
  const device = token ? findDevice(db, token) : undefined
  return device?.userId ? { ...device, userId: device.userId } : undefined
}

const deviceUser = (userId: string) => withProfile(db.select().from(tables.users).where(eq(tables.users.id, userId)).get()!)

/** For managing devices: an approved device must not be able to approve or remove others */
export async function getPersonalAuth(event: H3Event) {
  if (getDevice(event)) throw createError({ statusCode: 403, statusMessage: 'Not available on this device' })
  return getRequiredAuth(event)
}

export async function getPermissions(event: H3Event): Promise<string[]> {
  const device = getDevice(event)
  if (device) return device.canEdit ? ['write:portfolio'] : []
  if (process.env.NUXT_DEV_AUTH === 'true') return ['write:portfolio', 'read:portfolio']
  return (await event.context.kinde?.getPermissions?.())?.permissions || []
}

/**
 * Get or create a database user from a Kinde user
 * This ensures the user exists in our local database and returns the database user ID
 */
export async function getRequiredAuth(event: H3Event) {
  const device = getDevice(event)
  if (device) {
    if (!device.canEdit && event.method !== 'GET') throw createError({ statusCode: 403, statusMessage: 'This device can only view' })
    return deviceUser(device.userId)
  }

  // Check if dev auth mode is enabled
  if (process.env.NUXT_DEV_AUTH === 'true') {
    console.log('🔧 Dev auth mode enabled - using test user')

    // Return the existing test user from the database
    const testUser = db.select().from(tables.users).where(eq(tables.users.email, 'andre@biseth.net')).get()

    if (!testUser) {
      throw createError({
        statusCode: 500,
        statusMessage: 'Test user not found in dev mode'
      })
    }

    return withProfile(testUser)
  }

  try {
    const user = await event.context.kinde.getUser()

    if (!user) {
      throw createError({
        statusCode: 401,
        statusMessage: 'Authentication required'
      })
    }

    // Ensure the user exists in our database
    const profile = {
      email: user.email || '',
      firstName: user.given_name || null,
      lastName: user.family_name || null,
      picture: user.picture || null,
      updatedAt: new Date()
    }
    const dbUser = db.insert(tables.users)
      .values({ id: crypto.randomUUID(), kindeId: user.id, ...profile })
      .onConflictDoUpdate({ target: tables.users.kindeId, set: profile })
      .returning()
      .get()

    return { kindeUser: user, dbUser }
  } catch (error) {
    // If Kinde authentication fails, throw a proper 401 error
    if (error && typeof error === 'object' && 'statusCode' in error) {
      throw error
    }
    throw createError({
      statusCode: 401,
      statusMessage: 'Authentication required'
    })
  }
}

/**
 * Get a database user from a Kinde user (for read-only operations)
 * This finds an existing user in our local database
 */
export async function getOptionalAuth(event: H3Event) {
  const device = getDevice(event)
  if (device) return deviceUser(device.userId)

  // Check if dev auth mode is enabled
  if (process.env.NUXT_DEV_AUTH === 'true') {
    console.log('🔧 Dev auth mode enabled - using test user')

    // Return the existing test user from the database
    const testUser = db.select().from(tables.users).limit(1).get()

    if (!testUser) {
      return null
    }

    return withProfile(testUser)
  }

  const user = await event.context.kinde.getUser()

  if (!user) {
    return null
  }

  // Find the user in our database
  const dbUser = db.select().from(tables.users).where(eq(tables.users.kindeId, user.id)).get()

  return dbUser ? { kindeUser: user, dbUser } : null
}
