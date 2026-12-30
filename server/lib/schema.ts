import { sql } from 'drizzle-orm'
import { customType, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

/** Written as epoch milliseconds; some older rows and raw SQL with CURRENT_TIMESTAMP have UTC text */
const datetime = customType<{ data: Date, driverData: number | string }>({
  dataType: () => 'DATETIME',
  toDriver: value => value.getTime(),
  fromDriver: value => new Date(typeof value === 'string' && !value.includes('T') ? value.replace(' ', 'T') + 'Z' : value)
})

const boolean = customType<{ data: boolean, driverData: number }>({
  dataType: () => 'BOOLEAN',
  toDriver: Number,
  fromDriver: Boolean
})

// Not CURRENT_TIMESTAMP: that is text, which SQLite sorts after every number
const now = () => datetime().notNull().default(sql`(CAST(round(unixepoch('subsec') * 1000) AS INTEGER))`)

const portfolioId = () => text().notNull().references(() => portfolios.id, { onDelete: 'cascade', onUpdate: 'cascade' })

export const users = sqliteTable('users', {
  id: text().notNull().primaryKey(),
  kindeId: text().notNull(),
  email: text().notNull(),
  firstName: text(),
  lastName: text(),
  picture: text(),
  roles: text().notNull().default('[]'),
  permissions: text().notNull().default('[]'),
  createdAt: now(),
  updatedAt: datetime().notNull()
}, t => [
  uniqueIndex('users_kindeId_key').on(t.kindeId),
  uniqueIndex('users_email_key').on(t.email)
])

export const portfolios = sqliteTable('portfolios', {
  id: text().notNull().primaryKey(),
  name: text().notNull(),
  description: text(),
  userId: text().notNull().references(() => users.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  isDefault: boolean().notNull().default(sql`false`),
  currency: text().notNull().default('NOK'),
  cashBalance: real().notNull().default(0),
  createdAt: now(),
  updatedAt: datetime().notNull(),
  athDate: datetime(),
  athValue: real()
})

export const transactions = sqliteTable('transactions', {
  id: text().notNull().primaryKey(),
  portfolioId: portfolioId(),
  symbol: text().notNull(),
  isin: text(),
  type: text().notNull(),
  quantity: real().notNull(),
  price: real().notNull(),
  fees: real().notNull().default(0),
  amount: real(),
  currency: text().notNull().default('NOK'),
  date: datetime().notNull(),
  saldo: real(),
  notes: text(),
  createdAt: now(),
  updatedAt: datetime().notNull(),
  cancellationDate: datetime(),
  costBasis: real(),
  settlementDate: datetime(),
  slipNumber: text(),
  tradeDate: datetime(),
  verificationNumber: text()
})

export const holdings = sqliteTable('holdings', {
  id: text().notNull().primaryKey(),
  portfolioId: portfolioId(),
  symbol: text().notNull(),
  isin: text(),
  quantity: real().notNull(),
  avgPrice: real().notNull(),
  manualAvgPrice: real(),
  useManualAvgPrice: boolean().notNull().default(sql`false`),
  manualAvgPriceReason: text(),
  manualAvgPriceDate: datetime(),
  currency: text().notNull().default('NOK'),
  createdAt: now(),
  updatedAt: datetime().notNull()
}, t => [
  uniqueIndex('holdings_portfolioId_symbol_key').on(t.portfolioId, t.symbol)
])

export const marketData = sqliteTable('market_data', {
  isin: text().notNull().primaryKey(),
  symbol: text().notNull(),
  symbolYahoo: text(),
  longName: text(),
  shortName: text(),
  currency: text(),
  currentPrice: real(),
  regularMarketChange: real(),
  regularMarketChangePercent: real(),
  regularMarketPreviousClose: real(),
  regularMarketDayHigh: real(),
  regularMarketDayLow: real(),
  regularMarketDayRange: text(),
  regularMarketVolume: real(),
  regularMarketTime: datetime(),
  fiftyTwoWeekLow: real(),
  fiftyTwoWeekHigh: real(),
  fiftyTwoWeekLowChange: real(),
  fiftyTwoWeekHighChange: real(),
  fiftyTwoWeekLowChangePercent: real(),
  fiftyTwoWeekHighChangePercent: real(),
  fiftyTwoWeekRange: text(),
  exchange: text(),
  exchangeTimezoneName: text(),
  exchangeTimezoneShortName: text(),
  fullExchangeName: text(),
  marketState: text(),
  quoteType: text(),
  typeDisp: text(),
  firstTradeDateMilliseconds: real(),
  lastUpdated: now(),
  createdAt: now(),
  updatedAt: datetime().notNull()
})

export const athHistory = sqliteTable('ath_history', {
  id: text().notNull().primaryKey(),
  portfolioId: portfolioId(),
  athValue: real().notNull(),
  athDate: datetime().notNull(),
  surpassedAt: now(),
  newAthValue: real().notNull(),
  createdAt: now()
})
