export const COMMON_TRANSACTION_TYPES = ['BUY', 'SELL', 'DIVIDEND', 'DEPOSIT', 'WITHDRAWAL'] as const

export const OTHER_TRANSACTION_TYPES = [
  'INTEREST_CHARGE', 'DIVIDEND_REINVEST', 'REFUND', 'LIQUIDATION', 'REDEMPTION',
  'EXCHANGE_IN', 'EXCHANGE_OUT', 'SPIN_OFF_IN', 'TRANSFER_IN', 'RIGHTS_ALLOCATION', 'RIGHTS_ISSUE',
  'DECIMAL_LIQUIDATION', 'DECIMAL_WITHDRAWAL', 'SALDO_ADJUSTMENT'
] as const

// SPLIT and MERGER are left out on purpose: the holdings calculation ignores them
export const TRANSACTION_TYPES = [...COMMON_TRANSACTION_TYPES, ...OTHER_TRANSACTION_TYPES] as const

export type TransactionType = typeof TRANSACTION_TYPES[number]

/** Types that only move cash and are entered as a single amount */
export function isCashOnly(type: string): boolean {
  return ['DIVIDEND', 'DEPOSIT', 'WITHDRAWAL', 'INTEREST_CHARGE'].includes(type)
}

/** Signed effect on the cash balance: positive is money in, negative is money out */
export function cashImpact(type: string, quantity: number, price: number, fees = 0): number {
  const gross = Math.abs(quantity * price)
  switch (type) {
    case 'BUY':
    case 'WITHDRAWAL':
    case 'INTEREST_CHARGE':
    case 'DIVIDEND_REINVEST':
      return -(gross + fees)
    case 'SELL':
    case 'DIVIDEND':
    case 'DEPOSIT':
    case 'REFUND':
    case 'LIQUIDATION':
    case 'REDEMPTION':
    case 'DECIMAL_LIQUIDATION':
      return gross - fees
    case 'SALDO_ADJUSTMENT':
      return quantity * price
    default:
      // Exchanges, spin-offs, transfers and rights move shares, not cash
      return 0
  }
}

/** Norwegian account numbers: 11 digits, also written as 1234 56 78901 or 1234.56.78901 */
export function hideAccountNumbers(notes: string | null): string | null {
  return notes && notes.replace(/(?<![\d.,])\d{4}[ .]?\d{2}[ .]?\d{5}(?!\d)/g, '•••')
}
