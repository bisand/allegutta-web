export interface LotTransaction {
  symbol: string
  type: string
  quantity: number
  price: number
  fees: number
  amount: number | null
  costBasis: number | null
  date: Date
  verificationNumber: string | null
}

export interface Lot {
  quantity: number
  cost: number
}

const DUST = 1e-9 // what floating point leaves behind when a lot is used up

/** Removes the oldest shares first and returns them with the cost they carry */
function takeOldest(lots: Lot[], quantity: number): Lot[] {
  const taken: Lot[] = []
  let left = quantity
  while (left > DUST && lots.length > 0) {
    const lot = lots[0]!
    const part = Math.min(left, lot.quantity)
    const cost = lot.cost * part / lot.quantity
    taken.push({ quantity: part, cost })
    lot.quantity -= part
    lot.cost -= cost
    left -= part
    if (lot.quantity <= DUST) lots.shift()
  }
  return taken
}

const total = (lots: Lot[]) => lots.reduce((sum, lot) => sum + lot.quantity, 0)

/** Splits, mergers and ISIN changes are booked as two entries sharing date and verification number: old shares out, new shares in */
function pairConversions(transactions: LotTransaction[]) {
  const key = (t: LotTransaction) => `${t.date.getTime()}|${t.verificationNumber ?? ''}`
  const out = new Map<string, LotTransaction[]>()
  for (const t of transactions) {
    // A liquidation that paid out money is a sale, not a conversion
    if (t.type === 'EXCHANGE_OUT' || (t.type === 'LIQUIDATION' && !t.amount)) {
      out.set(key(t), [...out.get(key(t)) ?? [], t])
    }
  }
  const pairs = new Map<LotTransaction, LotTransaction>()
  for (const t of transactions) {
    const source = ['EXCHANGE_IN', 'SPIN_OFF_IN'].includes(t.type) && out.get(key(t))?.shift()
    if (source) pairs.set(t, source)
  }
  return pairs
}

/**
 * First in, first out, for a whole portfolio at once, because shares keep their cost when they change symbol.
 * Expects the transactions oldest first. Returns the lots still held per symbol.
 */
export function buildLots(transactions: LotTransaction[], warn: (message: string) => void = console.warn): Map<string, Lot[]> {
  const portfolio = new Map<string, Lot[]>()
  const lotsOf = (symbol: string) => {
    if (!portfolio.has(symbol)) portfolio.set(symbol, [])
    return portfolio.get(symbol)!
  }

  const pairs = pairConversions(transactions)
  const converted = new Set(pairs.values())

  for (const t of transactions) {
    const lots = lotsOf(t.symbol)

    switch (t.type) {
      case 'BUY':
        lots.push({ quantity: t.quantity, cost: t.quantity * t.price + t.fees })
        break

      case 'EXCHANGE_IN':
      case 'SPIN_OFF_IN':
      case 'TRANSFER_IN': {
        const source = pairs.get(t)
        const moved = source ? takeOldest(lotsOf(source.symbol), source.quantity) : []
        if (moved.length > 0) {
          // The broker's new quantity decides, since splits round fractions
          const ratio = t.quantity / total(moved)
          lots.push(...moved.map(lot => ({ quantity: lot.quantity * ratio, cost: lot.cost })))
        } else if (t.quantity > 0) {
          if (!t.costBasis) warn(`${t.type} ${t.symbol}: no earlier purchase or cost basis found, using the price`)
          lots.push({ quantity: t.quantity, cost: (t.costBasis || t.quantity * t.price) + t.fees })
        }
        break
      }

      case 'SELL':
      case 'EXCHANGE_OUT':
      case 'LIQUIDATION':
      case 'REDEMPTION':
      case 'DECIMAL_WITHDRAWAL': { // DECIMAL_LIQUIDATION is the payment for the same fraction, so it moves no shares
        if (converted.has(t)) break // already moved by the incoming entry
        const sold = total(takeOldest(lots, t.quantity))
        if (t.type === 'SELL' && t.quantity - sold > 1e-6) {
          warn(`SELL ${t.symbol}: ${t.quantity} sold, but only ${sold} were held`)
        }
        break
      }

      case 'REFUND': { // repaid capital lowers the cost by the same amount per share
        const perShare = t.quantity * t.price / total(lots)
        for (const lot of lots) lot.cost = Math.max(0, lot.cost - perShare * lot.quantity)
        break
      }
    }
  }

  return portfolio
}
