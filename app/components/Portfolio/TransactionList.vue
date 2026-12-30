<template>
  <div>
    <div class="flex flex-wrap gap-3">
      <input v-model="search" type="search" class="field min-w-0 basis-full sm:flex-1 sm:basis-40" :placeholder="$t('editor.search')" :aria-label="$t('editor.search')">
      <select v-model="typeFilter" class="field w-auto min-w-0 flex-1 pr-10 sm:flex-none" :aria-label="$t('transaction.type')">
        <option value="">{{ $t('editor.allTypes') }}</option>
        <option v-for="type in usedTypes" :key="type" :value="type">{{ $t(`transaction.types.${type}`) }}</option>
      </select>
      <slot name="actions" />
    </div>

    <p v-if="!filtered.length" class="panel mt-4 p-6 text-gray-700 dark:text-gray-300">
      {{ transactions.length ? $t('editor.noMatches') : emptyText }}
    </p>
    <ul v-else class="panel mt-4 divide-y divide-gray-200 dark:divide-gray-700">
      <li v-for="transaction in filtered.slice(0, visible)" :key="transaction.id">
        <slot :transaction="transaction">
          <PortfolioTransactionRow :transaction="transaction" class="px-4 py-3 sm:px-6" />
        </slot>
      </li>
    </ul>
    <button v-if="filtered.length > visible" type="button" class="btn btn-secondary mt-4 w-full" @click="visible += 50">
      {{ $t('editor.showMore', { count: filtered.length - visible }) }}
    </button>
  </div>
</template>

<script setup lang="ts">
import type { Holding, Transaction } from '~/stores/portfolio'

const props = withDefaults(defineProps<{
  transactions: Transaction[]
  holdings: Holding[]
  emptyText: string
  initialCount?: number
}>(), { initialCount: 50 })

const search = ref('')
const typeFilter = ref('')
const visible = ref(props.initialCount)
watch([search, typeFilter], () => { visible.value = props.initialCount })

const usedTypes = computed(() => TRANSACTION_TYPES.filter(type => props.transactions.some(tx => tx.type === type)))
const filtered = computed(() => {
  const words = search.value.trim().toLowerCase()
  const names = new Map(props.holdings.map(h => [h.symbol, h.instrumentName]))
  return props.transactions.filter(tx =>
    (!typeFilter.value || tx.type === typeFilter.value)
    && (!words || `${tx.symbol} ${names.get(tx.symbol) ?? ''} ${tx.notes ?? ''}`.toLowerCase().includes(words)))
})
</script>
