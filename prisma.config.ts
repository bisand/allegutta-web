import { defineConfig } from 'prisma/config'

// Prisma 7 no longer reads .env by itself
try {
  process.loadEnvFile()
} catch {
  // no .env file, as in the Docker build
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: {
    // Not env(): `prisma generate` must work in the Docker build, where no database is configured
    url: process.env.NUXT_DATABASE_URL ?? 'file:./dev.db'
  }
})
