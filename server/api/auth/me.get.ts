import { getDevice, getOptionalAuth, getPermissions } from '../../lib/auth'

export default defineEventHandler(async (event) => {
  try {
    // Use the auth helper that handles both dev and production modes
    const auth = await getOptionalAuth(event)

    if (!auth) {
      return null
    }

    const { kindeUser, dbUser } = auth

    const isDevice = !!getDevice(event)

    return {
      id: dbUser.id,
      kindeId: kindeUser.id,
      email: kindeUser.email || '',
      firstName: kindeUser.given_name || null,
      lastName: kindeUser.family_name || null,
      name: `${kindeUser.given_name || ''} ${kindeUser.family_name || ''}`.trim() || kindeUser.email || '',
      picture: kindeUser.picture || null,
      isDevice,
      roles: [] as string[], // TODO: Get roles from Kinde or database
      permissions: await getPermissions(event),
      createdAt: dbUser.createdAt,
      updatedAt: dbUser.updatedAt
    }
  } catch (error: unknown) {
    // Silently return null for authentication errors to avoid console spam
    // Only log non-authentication errors
    if (error && typeof error === 'object' && 'message' in error) {
      const message = error.message as string
      if (!message.includes('authentication credential') && !message.includes('Not authenticated')) {
        console.error('Error in /api/auth/me:', error)
      }
    }
    return null
  }
})

