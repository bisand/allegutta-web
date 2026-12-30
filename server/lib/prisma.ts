import { PrismaClient } from '@prisma/client'
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3'

// Global type declaration for development singleton
declare global {
  var __prisma: PrismaClient | undefined
}

function createClient() {
  const url = process.env.NUXT_DATABASE_URL
  if (!url) throw new Error('NUXT_DATABASE_URL is not set')
  // Existing rows store dates as epoch milliseconds; the adapter's ISO default would break sorting and filtering
  return new PrismaClient({ adapter: new PrismaBetterSqlite3({ url }, { timestampFormat: 'unixepoch-ms' }) })
}

// Create a singleton instance of Prisma Client
const prisma = process.env.NODE_ENV === 'production'
  ? createClient()
  : globalThis.__prisma || (globalThis.__prisma = createClient())

export default prisma
