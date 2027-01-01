import { and, eq, gte, isNotNull, isNull, lt, ne, or, sql } from 'drizzle-orm'
import db, { eqOrNull, tables } from '../../../../lib/db'
import { getRequiredAuth } from '../../../../lib/auth'
import { updateCashBalance, updateHoldings } from '../../../../lib/portfolioCalculations'

interface CSVRow {
  [key: string]: string
}

interface TransactionData {
  portfolioId: string
  symbol: string
  isin?: string | null
  type: 'BUY'|'SELL'|'DIVIDEND'|'DEPOSIT'|'WITHDRAWAL'|'REFUND'|'LIQUIDATION'|'REDEMPTION'|'EXCHANGE_IN'|'EXCHANGE_OUT'|'SPIN_OFF_IN'|'DECIMAL_LIQUIDATION'|'DECIMAL_WITHDRAWAL'|'RIGHTS_ALLOCATION'|'TRANSFER_IN'|'DIVIDEND_REINVEST'|'INTEREST_CHARGE'|'RIGHTS_ISSUE'|'SALDO_ADJUSTMENT'
  quantity: number
  price: number
  fees: number
  costBasis?: number | null
  tradeDate?: Date | null
  settlementDate?: Date | null
  verificationNumber?: string | null
  slipNumber?: string | null
  cancellationDate?: Date | null
  amount?: number | null
  currency: string
  date: Date
  notes: string | null
  saldo?: number | null
}

function mapTransactionType(norwegianType: string): string | null {
  const typeMap: { [key: string]: string } = {
    'KJØPT': 'BUY',
    'SALG': 'SELL',
    'UTBYTTE': 'DIVIDEND',
    'INNSKUDD': 'DEPOSIT',
    'UTTAK INTERNET': 'WITHDRAWAL',
    'TILBAKEBETALING': 'REFUND',
    'INNL. VP LIKVID': 'LIQUIDATION',
    'INNLØSN. UTTAK VP': 'REDEMPTION',
    'BYTTE INNLEGG VP': 'EXCHANGE_IN',
    'BYTTE UTTAK VP': 'EXCHANGE_OUT',
    'UTSKILLING FISJON IN': 'SPIN_OFF_IN',
    'SLETTING DESIM. LIKV': 'DECIMAL_LIQUIDATION',
    'SLETTING DESIM. UTTA': 'DECIMAL_WITHDRAWAL',
    'SPLITT UTTAK VP': 'LIQUIDATION',        // Split withdrawal - liquidates old position
    'SPLITT INNLEGG VP': 'SPIN_OFF_IN',      // Split deposit - creates new position

    // Additional Norwegian transaction types
    'INNSKUDD KONTANTER': 'DEPOSIT',         // Cash deposit
    'TILDELING INNLEGG RE': 'RIGHTS_ALLOCATION', // Rights allocation
    'INNLEGG OVERFØRING': 'TRANSFER_IN',     // Transfer deposit  
    'SLETTING UTTAK VP': 'LIQUIDATION',      // Deletion withdrawal
    'UTBYTTE INNLEGG VP': 'DIVIDEND',        // Dividend deposit
    'REINVESTERT UTBYTTE': 'DIVIDEND_REINVEST', // Reinvested dividend
    'OVERBELÅNINGSRENTE': 'INTEREST_CHARGE', // Overdraft interest (negative)
    'EMISJON INNLEGG VP': 'RIGHTS_ISSUE',    // Rights issue/emission
    'DEBETRENTE': 'INTEREST_CHARGE'          // Debit interest (negative)
  }

  return typeMap[norwegianType] || null
}

function parseNorwegianDate(dateStr: string): Date {
  // Format: YYYY-MM-DD
  const parts = dateStr.split('-')
  if (parts.length === 3) {
    return new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]))
  }
  throw new Error(`Invalid date format: ${dateStr}`)
}

function parseNorwegianNumber(numberStr: string): number {
  if (!numberStr || numberStr.trim() === '') return 0
  // Remove any whitespace and handle Norwegian decimal format
  return parseFloat(numberStr.replace(/\s/g, '').replace(',', '.')) || 0
}

type Movement = Pick<TransactionData, 'symbol' | 'quantity' | 'price' | 'date' | 'amount'> & { type: string }

const daysApart = (a: Movement, b: Movement) => Math.abs(a.date.getTime() - b.date.getTime()) / (24 * 60 * 60 * 1000)

/** People round prices, guess fees and use the trade date, so an entry typed in by hand rarely equals the broker's exactly */
function isSameTransaction(typed: Movement, broker: Movement) {
  if (typed.type !== broker.type || daysApart(typed, broker) > 7) return false
  if (broker.symbol !== 'CASH' && typed.symbol !== broker.symbol) return false
  const sameAmount = !!broker.amount && Math.abs((typed.amount ?? 0) - broker.amount) <= 1
  return sameAmount || (typed.quantity === broker.quantity && Math.abs(typed.price - broker.price) <= broker.price * 0.01)
}

// POST /api/portfolios/[id]/transactions/import - Import transactions from CSV
export default defineEventHandler(async (event) => {

  const { dbUser } = await getRequiredAuth(event)

  const portfolioId = getRouterParam(event, 'id')
  const body = await readBody(event)

  if (!portfolioId) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Portfolio ID is required'
    })
  }

  if (!body.csvData) {
    throw createError({
      statusCode: 400,
      statusMessage: 'CSV data is required'
    })
  }

  try {
    // Verify portfolio belongs to user
    const portfolio = db.select().from(tables.portfolios)
      .where(and(eq(tables.portfolios.id, portfolioId), eq(tables.portfolios.userId, dbUser.id)))
      .get()

    if (!portfolio) {
      throw createError({
        statusCode: 404,
        statusMessage: 'Portfolio not found'
      })
    }

    // Parse CSV data
    const lines = body.csvData.split('\n').filter((line: string) => line.trim())
    if (lines.length < 2) {
      throw createError({
        statusCode: 400,
        statusMessage: 'Invalid CSV format'
      })
    }

    const headers = parseCSVLine(lines[0])
    const transactions: TransactionData[] = []
    const errors: string[] = []
    let successCount = 0
    let skippedCount = 0
    let matchedCount = 0
    const knownIds = new Set<string>()

    // Parse all transactions first to sort them chronologically
    const parsedTransactions: Array<{
      csvRow: CSVRow,
      date: Date,
      lineNumber: number,
      id: number
    }> = []

    for (let i = 1; i < lines.length; i++) {
      try {
        const values = parseCSVLine(lines[i])
        if (values.length !== headers.length) {
          errors.push(`Line ${i + 1}: Invalid number of columns`)
          continue
        }

        // Create object from headers and values
        const csvRow: CSVRow = {}
        headers.forEach((header, index) => {
          csvRow[header] = values[index]
        })

        // Parse date and ID for proper sorting
        const date = parseNorwegianDate(csvRow.Bokføringsdag)
        const id = parseInt(csvRow.Id) || 0  // Use Id field for correct chronological order
        parsedTransactions.push({
          csvRow,
          date,
          lineNumber: i + 1,
          id
        })
      } catch (error) {
        errors.push(`Line ${i + 1}: Error parsing line - ${error}`)
      }
    }

    // Sort transactions by ID (chronological order) to maintain correct saldo progression
    // ID provides the exact sequence that matches the saldo field progression
    parsedTransactions.sort((a, b) => a.id - b.id)

    // Now process transactions in chronological order
    for (const { csvRow, lineNumber } of parsedTransactions) {
      try {
        // Map transaction type
  const mappedTransactionType = mapTransactionType(csvRow.Transaksjonstype)
  if (!mappedTransactionType) {
          skippedCount++
          continue // Skip unsupported transaction types
        }

  // Handle cash transactions (deposits, withdrawals, dividends, etc.)
  let symbol = csvRow.Verdipapir ? csvRow.Verdipapir.toUpperCase() : null
  // Narrow the mapped transaction type to the TransactionData union
  const transactionType = mappedTransactionType as TransactionData['type']

        // Get portfolio currency for dynamic cash holdings
        const portfolioCurrency = portfolio.currency || 'NOK'

        // For cash transactions without a security symbol, use CASH with portfolio currency
        if (!symbol || symbol.trim() === '') {
          if (['DEPOSIT', 'WITHDRAWAL', 'REFUND', 'DIVIDEND', 'DIVIDEND_REINVEST', 'TRANSFER_IN', 'INTEREST_CHARGE'].includes(transactionType)) {
            symbol = 'CASH'
          } else {
            // Skip other transactions without securities
            skippedCount++
            continue
          }
        }

        // Special handling: Dividends should always use portfolio currency for cash symbol
        if (['DIVIDEND', 'DIVIDEND_REINVEST'].includes(transactionType)) {
          symbol = 'CASH'
          // Keep original transaction type - don't change it to 'DEPOSIT'
        }

        // Special handling: Interest and transfer transactions should use CASH
        if (['INTEREST_CHARGE', 'TRANSFER_IN'].includes(transactionType)) {
          symbol = 'CASH'
        }

        // Keep exchange transactions as their original types - don't convert to BUY/SELL
        // The holdings calculation will handle the cash flow appropriately

        const quantity = parseNorwegianNumber(csvRow.Antall)
        const price = parseNorwegianNumber(csvRow.Kurs)
        const amount = parseNorwegianNumber(csvRow.Beløp) // Cash amount from Beløp column
        const fees = parseNorwegianNumber(csvRow['Totale Avgifter']) || parseNorwegianNumber(csvRow.Kurtasje) || 0
        
  // Capture Kjøpsverdi (cost basis) and other broker fields explicitly instead of embedding into notes
  const notesOriginal = csvRow.Transaksjonstekst || null
  const parsedCostBasis = csvRow.Kjøpsverdi ? parseNorwegianNumber(csvRow.Kjøpsverdi) : null

  // Parse some additional optional broker fields present in the CSV
  const parsedTradeDate = csvRow.Handelsdag ? parseNorwegianDate(csvRow.Handelsdag) : null
  const parsedSettlementDate = csvRow.Oppgjørsdag ? parseNorwegianDate(csvRow.Oppgjørsdag) : null
  const parsedVerificationNumber = csvRow.Verifikationsnummer ? csvRow.Verifikationsnummer.trim() : null
  const parsedSlipNumber = csvRow.Sluttseddelnummer ? csvRow.Sluttseddelnummer.trim() : null
  const parsedCancellationDate = csvRow.Makuleringsdato ? parseNorwegianDate(csvRow.Makuleringsdato) : null

        // Handle different transaction types
        let finalQuantity = Math.abs(quantity || 0)
        let finalPrice = price || 1.0

        if (symbol === 'CASH') {
          // For cash transactions, use the Beløp (amount) column
          finalQuantity = Math.abs(amount || 0)
          finalPrice = 1.0

          // For withdrawals, make quantity negative to represent cash going out
          if (transactionType === 'WITHDRAWAL') {
            finalQuantity = -finalQuantity
          }
        } else {
          // For security transactions, validate quantity and price
          if ((transactionType === 'BUY' || transactionType === 'SELL') && (finalQuantity <= 0 || finalPrice <= 0)) {
            errors.push(`Line ${lineNumber}: Invalid quantity or price for ${transactionType} transaction`)
            continue
          }
        }

        // Compare with the values we store, so re-importing a file never duplicates rows
        const existingTransaction = db.select().from(tables.transactions)
          .where(and(
            eq(tables.transactions.portfolioId, portfolioId),
            eq(tables.transactions.type, transactionType),
            or(
              and(
                eq(tables.transactions.symbol, symbol),
                eq(tables.transactions.date, parseNorwegianDate(csvRow.Bokføringsdag)),
                eq(tables.transactions.quantity, finalQuantity),
                eq(tables.transactions.price, finalPrice),
                eqOrNull(tables.transactions.notes, notesOriginal)
              ),
              // Entries typed in by hand keep their own note and symbol when they get their number from the broker
              parsedVerificationNumber
                ? and(
                    eq(tables.transactions.verificationNumber, parsedVerificationNumber),
                    eq(tables.transactions.amount, amount),
                    symbol === 'CASH' ? undefined : and(eq(tables.transactions.symbol, symbol), eq(tables.transactions.quantity, finalQuantity))
                  )
                : undefined
            )
          ))
          .get()

        if (existingTransaction) {
          knownIds.add(existingTransaction.id)
          skippedCount++
          continue // Skip duplicate transactions
        }

        // Extract ISIN if available
        let isin: string | null = null

        // Check common Norwegian CSV ISIN field names
        if (csvRow.ISIN) {
          isin = csvRow.ISIN.trim()
        } else if (csvRow.Isin) {
          isin = csvRow.Isin.trim()
        } else if (csvRow.isin) {
          isin = csvRow.isin.trim()
        }

        // Validate ISIN format (12 characters: 2 letters + 9 alphanumeric + 1 check digit)
        if (isin && !/^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(isin)) {
          console.warn(`Invalid ISIN format for ${symbol}: ${isin}`)
          isin = null
        }

        const transactionData = {
          portfolioId: portfolioId,
          symbol: symbol,
          isin: isin,
          type: transactionType,
          quantity: finalQuantity,
          price: finalPrice,
          fees: fees,
          costBasis: parsedCostBasis,
          tradeDate: parsedTradeDate,
          settlementDate: parsedSettlementDate,
          verificationNumber: parsedVerificationNumber,
          slipNumber: parsedSlipNumber,
          // Only include cancellationDate if it's not null to avoid DB errors
          ...(parsedCancellationDate && { cancellationDate: parsedCancellationDate }),
          currency: portfolioCurrency,
          date: parseNorwegianDate(csvRow.Bokføringsdag),
          notes: notesOriginal,
          saldo: csvRow.Saldo ? parseNorwegianNumber(csvRow.Saldo) : null,  // Store broker's saldo if available
          amount: amount  // Store the original beløp amount for accurate saldo calculations
        }

        transactions.push(transactionData)
      } catch (error) {
        errors.push(`Line ${lineNumber}: ${error instanceof Error ? error.message : 'Unknown error'}`)
      }
    }

    if (transactions.length > 0) {
      const inPortfolio = eq(tables.transactions.portfolioId, portfolioId)
      const nextDay = (day: number) => new Date(day + 24 * 60 * 60 * 1000)

      db.transaction((tx) => {
        const cashAfter = (day: number) => tx.select({ total: sql<number>`COALESCE(SUM(${tables.transactions.amount}), 0)` })
          .from(tables.transactions)
          .where(and(inPortfolio, lt(tables.transactions.date, nextDay(day))))
          .get()!.total

        // Entries typed in by hand lack the broker's number. When the file has the same one, give it the details from
        // the broker instead of adding it again, but keep the note.
        const typed = tx.select().from(tables.transactions).where(and(inPortfolio, isNull(tables.transactions.verificationNumber))).all()
          .filter(t => !knownIds.has(t.id))
        const pairs = transactions.map((transaction) => {
          const match = typed.filter(t => isSameTransaction(t, transaction))
            .sort((a, b) => daysApart(a, transaction) - daysApart(b, transaction))[0]
          if (match) typed.splice(typed.indexOf(match), 1)
          return { transaction, match }
        })

        // The broker's balance after each day from the first changed one. Filling in older transactions must not change the
        // cash on later days that already match it. Balances that do not match were calculated here, not by the broker.
        const changedDays = pairs.flatMap(({ transaction, match }) => [transaction, match ?? transaction]).map(t => t.date.getTime())
        const firstDay = Math.min(...changedDays)
        const expected = new Map(tx.select({ date: tables.transactions.date, saldo: tables.transactions.saldo }).from(tables.transactions)
          .where(and(inPortfolio, gte(tables.transactions.date, new Date(firstDay)), isNotNull(tables.transactions.saldo), ne(tables.transactions.type, 'SALDO_ADJUSTMENT')))
          .all()
          .map(t => [t.date.getTime(), t.saldo!] as const)
          .filter(([day, balance]) => Math.abs(cashAfter(day) - balance) <= 1))
        for (const day of changedDays) expected.delete(day)

        for (const { transaction, match } of pairs) {
          const { symbol, quantity, price, fees, isin, notes, ...details } = transaction
          const updatedAt = new Date()
          if (match) {
            // A dividend typed in on a share stays there, with the number of shares
            const trade = match.symbol === symbol ? { quantity, price, fees } : {}
            tx.update(tables.transactions).set({ ...details, ...trade, isin: isin ?? match.isin, notes: match.notes ?? notes, updatedAt })
              .where(eq(tables.transactions.id, match.id)).run()
            matchedCount++
          } else {
            tx.insert(tables.transactions).values({ ...transaction, id: `txn-${portfolioId}-${crypto.randomUUID()}`, updatedAt }).run()
            successCount++
          }
        }

        // The file knows best; the rows are sorted, so the last balance of a day wins
        for (const { date, csvRow } of parsedTransactions) {
          if (csvRow.Saldo && date.getTime() >= firstDay) expected.set(date.getTime(), parseNorwegianNumber(csvRow.Saldo))
        }

        for (const [day, balance] of [...expected].sort(([a], [b]) => a - b)) {
          if (Math.abs(cashAfter(day) - balance) <= 1) continue

          // Replace the adjustment of that day, which shrinks or disappears when the missing history arrives
          tx.delete(tables.transactions)
            .where(and(inPortfolio, eq(tables.transactions.type, 'SALDO_ADJUSTMENT'), gte(tables.transactions.date, new Date(day)), lt(tables.transactions.date, nextDay(day))))
            .run()
          const adjustment = balance - cashAfter(day)
          if (Math.abs(adjustment) <= 1) continue

          tx.insert(tables.transactions).values({
            id: `txn-${portfolioId}-${crypto.randomUUID()}`,
            portfolioId,
            symbol: 'CASH',
            type: 'SALDO_ADJUSTMENT',
            quantity: adjustment,
            price: 1,
            fees: 0,
            amount: adjustment,
            currency: portfolio.currency || 'NOK',
            date: new Date(day + 1000), // after the other transactions that day
            notes: `Saldo adjustment. Expected: ${balance - adjustment}, Broker: ${balance}, Adjustment: ${adjustment}`,
            saldo: balance,
            updatedAt: new Date()
          }).run()
        }
      })

      await updateCashBalance(portfolioId)
      updateHoldings(portfolioId)
    }

    return {
      success: true,
      message: `Import completed. ${successCount} transactions imported, ${matchedCount} matched, ${skippedCount} skipped.`,
      data: {
        imported: successCount,
        matched: matchedCount,
        skipped: skippedCount,
        errors: errors
      }
    }
  } catch (error) {
    console.error('Import error:', error)
    throw createError({
      statusCode: 500,
      statusMessage: error instanceof Error ? error.message : 'Failed to import transactions'
    })
  }
})
