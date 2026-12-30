import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import db from './db'
import { migrateCashNamingConvention } from './cashMigration'

/** Applies pending migrations from drizzle/, relative to where the server is started. Creates the tables in an empty database. */
export async function initializeDatabase() {
  if (process.env.NUXT_AUTO_DB_UPDATE !== 'false') migrate(db, { migrationsFolder: 'drizzle' })

  try {
    await migrateCashNamingConvention()
  } catch (migrationError) {
    // Don't fail startup for data migration issues - just log them
    console.error('⚠️  Data migration warning:', migrationError)
  }
}
