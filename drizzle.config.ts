import { defineConfig } from 'drizzle-kit'

try {
  process.loadEnvFile()
} catch {
  // no .env file
}

export default defineConfig({
  dialect: 'sqlite',
  schema: './server/lib/schema.ts',
  dbCredentials: { url: (process.env.NUXT_DATABASE_URL ?? 'file:./dev.db').replace(/^file:/, '') }
})
