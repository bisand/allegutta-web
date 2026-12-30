# Database

SQLite, accessed through [Drizzle ORM](https://orm.drizzle.team). The tables are defined in `server/lib/schema.ts`, and `drizzle/` holds one SQL migration per change.

The server applies migrations that have not run yet when it starts, and creates the tables in an empty database. Set `NUXT_AUTO_DB_UPDATE=false` to turn that off, and run `pnpm db:migrate` yourself.

## Changing the schema

1. Edit `server/lib/schema.ts`
2. Run `pnpm db:generate`, which writes a new file in `drizzle/`
3. **Read the SQL.** SQLite can't alter most column properties, so Drizzle may rebuild the table. Never edit a migration that has already been deployed.
4. Restart the server, or run `pnpm db:migrate`
5. Commit the schema and the migration together

Don't use `drizzle-kit push`. It tries to rebuild tables that were created by Prisma, without asking.

## Commands

```bash
pnpm db:init       # Create or update ./dev.db
pnpm db:migrate    # Apply migrations to NUXT_DATABASE_URL
pnpm db:generate   # Create a migration from schema changes
pnpm db:studio     # Browse the database
pnpm db:reset      # Delete ./dev.db and create it again
```

## Production

The server does not take a backup before it migrates. Before deploying a version with a new migration, run `./scripts/backup.sh production`, or use `./scripts/deploy-production.sh`, which backs up first.

## Databases created by Prisma

The first migration, `0000_init.sql`, only creates tables that are missing, so existing databases keep their tables and data. The old `_prisma_migrations` table is no longer used and can stay.

Dates are stored as epoch milliseconds. Some older rows, and values set by SQL with `CURRENT_TIMESTAMP`, are UTC text. `datetime` in the schema reads both.
