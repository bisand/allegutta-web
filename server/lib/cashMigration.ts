import { eq, like } from 'drizzle-orm'
import db, { tables } from './db'

/**
 * CASH naming convention migration
 * 
 * Migrates from CASH_XXX naming (e.g., CASH_NOK) to simple CASH with currency field
 * This migration is safe to run multiple times and will only update existing records
 */

interface MigrationResult {
  transactionsUpdated: number
  holdingsUpdated: number
  alreadyMigrated: boolean
}

export async function migrateCashNamingConvention(): Promise<MigrationResult> {
  console.log('🔄 Checking CASH naming convention migration...')
  
  try {
    // Check if migration is needed by looking for CASH_* patterns
    const cashTransactionsCount = await db.$count(tables.transactions, like(tables.transactions.symbol, 'CASH_%'))
    
    const cashHoldingsCount = await db.$count(tables.holdings, like(tables.holdings.symbol, 'CASH_%'))
    
    if (cashTransactionsCount === 0 && cashHoldingsCount === 0) {
      console.log('✅ CASH naming convention migration not needed (already up-to-date)')
      return {
        transactionsUpdated: 0,
        holdingsUpdated: 0,
        alreadyMigrated: true
      }
    }
    
    console.log(`📊 Found ${cashTransactionsCount} CASH_* transactions and ${cashHoldingsCount} CASH_* holdings to migrate`)
    
    // Validate existing data before migration
    await validateCashData()
    
    // Perform the migration in a transaction
    const result = db.transaction((tx) => {
      const transactionsUpdated = tx.update(tables.transactions).set({ symbol: 'CASH' }).where(like(tables.transactions.symbol, 'CASH_%')).run().changes
      const holdingsUpdated = tx.update(tables.holdings).set({ symbol: 'CASH' }).where(like(tables.holdings.symbol, 'CASH_%')).run().changes
      console.log(`✅ Updated ${transactionsUpdated} transactions and ${holdingsUpdated} holdings from CASH_* to CASH`)
      return { transactionsUpdated, holdingsUpdated }
    })
    
    // Verify migration success
    await verifyMigration()
    
    console.log('✅ CASH naming convention migration completed successfully')
    return {
      ...result,
      alreadyMigrated: false
    }
    
  } catch (error) {
    console.error('❌ CASH naming convention migration failed:', error)
    throw new Error(`Migration failed: ${error instanceof Error ? error.message : 'Unknown error'}`, { cause: error })
  }
}

async function validateCashData(): Promise<void> {
  // Get all CASH_* transactions to validate consistency
  const cashTransactions = db.select().from(tables.transactions).where(like(tables.transactions.symbol, 'CASH_%')).all()
  
  const inconsistencies: string[] = []
  
  for (const transaction of cashTransactions) {
    const expectedCurrency = transaction.symbol.replace('CASH_', '')
    if (transaction.currency !== expectedCurrency) {
      inconsistencies.push(
        `Transaction ${transaction.id}: symbol=${transaction.symbol} but currency=${transaction.currency}`
      )
    }
  }
  
  // Get all CASH_* holdings to validate consistency
  const cashHoldings = db.select().from(tables.holdings).where(like(tables.holdings.symbol, 'CASH_%')).all()
  
  for (const holding of cashHoldings) {
    const expectedCurrency = holding.symbol.replace('CASH_', '')
    if (holding.currency !== expectedCurrency) {
      inconsistencies.push(
        `Holding ${holding.id}: symbol=${holding.symbol} but currency=${holding.currency}`
      )
    }
  }
  
  if (inconsistencies.length > 0) {
    console.warn('⚠️  Found data inconsistencies (proceeding with migration):')
    inconsistencies.forEach(issue => console.warn(`   ${issue}`))
  }
}

async function verifyMigration(): Promise<void> {
  // Check that no CASH_* symbols remain
  const remainingCashTransactions = await db.$count(tables.transactions, like(tables.transactions.symbol, 'CASH_%'))
  
  const remainingCashHoldings = await db.$count(tables.holdings, like(tables.holdings.symbol, 'CASH_%'))
  
  if (remainingCashTransactions > 0 || remainingCashHoldings > 0) {
    throw new Error(
      `Migration verification failed: ${remainingCashTransactions} CASH_* transactions and ${remainingCashHoldings} CASH_* holdings still remain`
    )
  }
  
  // Count new CASH entries
  const newCashTransactions = await db.$count(tables.transactions, eq(tables.transactions.symbol, 'CASH'))
  
  const newCashHoldings = await db.$count(tables.holdings, eq(tables.holdings.symbol, 'CASH'))
  
  console.log(`📊 Migration verification: ${newCashTransactions} CASH transactions, ${newCashHoldings} CASH holdings`)
}