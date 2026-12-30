import { initializeDatabase } from '../lib/database'

export default defineNitroPlugin(async (_nitroApp) => {
  try {
    await initializeDatabase()
    console.log('🎉 Database is up to date - server ready!')
  } catch (error) {
    console.error('💥 Database initialization failed, server starting with limited functionality')
    console.error('Error:', error)
  }
})
