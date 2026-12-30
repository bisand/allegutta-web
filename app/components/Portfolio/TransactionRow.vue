<template>
  <div class="flex items-start justify-between gap-4 text-left tabular-nums">
    <div class="min-w-0">
      <p class="truncate font-medium text-gray-900 dark:text-white">
        {{ title }}
      </p>
      <p class="truncate text-sm text-gray-600 dark:text-gray-400">
        {{ formatDate(transaction.date) }}<template v-if="detail">, {{ detail }}</template>
      </p>
    </div>
    <p class="shrink-0 font-medium" :class="amount > 0 ? changeClass(amount) : 'text-gray-900 dark:text-white'">
      {{ formatCurrencyChange(amount, transaction.currency).value }}
    </p>
  </div>
</template>

<script setup lang="ts">
import type { Transaction } from '~/stores/portfolio'

const props = defineProps<{ transaction: Transaction }>()

const { t } = useI18n()
const { formatDate } = useDateTime()
const { formatCurrencyChange, formatNumber } = useCurrency()

const title = computed(() => {
  const type = t(`transaction.types.${props.transaction.type}`)
  return props.transaction.symbol === 'CASH' ? type : `${type} ${props.transaction.symbol}`
})

const amount = computed(() => props.transaction.amount ?? 0)

const detail = computed(() => {
  const { symbol, quantity, price, notes } = props.transaction
  if (symbol === 'CASH') return notes
  return t('transaction.sharesAt', { quantity: formatNumber(quantity, Number.isInteger(quantity) ? 0 : 2), price: formatNumber(price, 2) })
})
</script>
