import { z } from 'zod'

const transactionSchema = z.object({
  symbol: z.string().trim().min(1).max(50).toUpperCase(),
  isin: z.string().trim().toUpperCase().regex(/^[A-Z]{2}[A-Z0-9]{9}[0-9]$/).nullish(),
  type: z.enum(TRANSACTION_TYPES),
  quantity: z.coerce.number(),
  price: z.coerce.number().min(0),
  fees: z.coerce.number().min(0).default(0),
  // Broker's exact cash movement; derived from the other fields when absent
  amount: z.coerce.number().optional(),
  date: z.coerce.date(),
  notes: z.string().trim().max(1000).nullish()
}).refine(t => !['BUY', 'SELL'].includes(t.type) || (t.symbol !== 'CASH' && t.quantity > 0 && t.price > 0), {
  message: 'Buying and selling requires a security, a quantity and a price'
})

export function parseTransaction(input: unknown) {
  const result = transactionSchema.safeParse(input)
  if (!result.success) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid transaction', data: result.error.issues })
  }
  const { amount, isin, notes, ...rest } = result.data
  return {
    ...rest,
    isin: isin || null,
    notes: notes || null,
    amount: amount ?? cashImpact(rest.type, rest.quantity, rest.price, rest.fees)
  }
}
