import { sql } from 'drizzle-orm'
import { customType, primaryKey, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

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

/** Logins approved from another device. Without a user it is waiting for someone to enter the code. */
export const devices = sqliteTable('devices', {
  id: text().notNull().primaryKey(),
  tokenHash: text().notNull(),
  code: text(),
  name: text().notNull(),
  userId: text().references(() => users.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  canEdit: boolean().notNull().default(sql`false`),
  remember: boolean().notNull().default(sql`false`),
  createdAt: now(),
  expiresAt: datetime().notNull()
}, t => [
  uniqueIndex('devices_tokenHash_key').on(t.tokenHash),
  uniqueIndex('devices_code_key').on(t.code)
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
  athValue: real(),
  /** Number of shares in the club on 31 December, by year */
  shareCounts: text({ mode: 'json' }).$type<Record<string, number>>()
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

/** Closing prices as they were that day, not adjusted for later splits. Kept after a share is delisted, when Yahoo no longer has them. */
export const priceHistory = sqliteTable('price_history', {
  isin: text().notNull(),
  date: text().notNull(), // yyyy-mm-dd
  close: real().notNull()
}, t => [
  primaryKey({ columns: [t.isin, t.date] })
])

export const athHistory = sqliteTable('ath_history', {
  id: text().notNull().primaryKey(),
  portfolioId: portfolioId(),
  athValue: real().notNull(),
  athDate: datetime().notNull(),
  surpassedAt: now(),
  newAthValue: real().notNull(),
  createdAt: now()
})
