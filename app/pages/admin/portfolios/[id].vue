<template>
  <div class="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
    <div v-if="!portfolio" class="py-24 text-center">
      <h1 class="text-2xl font-semibold text-gray-900 dark:text-white">{{ $t('portfolioPage.notFound') }}</h1>
      <NuxtLink :to="localePath('/admin/portfolios')" class="btn btn-secondary mt-6">{{ $t('portfolio.allPortfolios') }}</NuxtLink>
    </div>

    <template v-else>
      <div class="flex items-start justify-between gap-4">
        <div>
          <h1 class="text-2xl font-semibold text-gray-900 dark:text-white">{{ portfolio.name }}</h1>
          <p class="mt-1 tabular-nums text-gray-600 dark:text-gray-400">
            {{ $t('editor.summary', { total: money(portfolio.totalValue), cash: money(portfolio.cashBalance) }) }}
          </p>
        </div>
        <NuxtLink :to="localePath(`/portfolio/${id}`)" class="btn btn-secondary shrink-0">
          <EyeIcon class="size-5" aria-hidden="true" />
          {{ $t('common.view') }}
        </NuxtLink>
      </div>

      <nav class="mt-6 flex border-b border-gray-300 dark:border-gray-700" :aria-label="$t('portfolio.editPortfolio')">
        <NuxtLink v-for="name in tabs" :key="name" :to="{ query: { tab: name } }" replace class="-mb-px flex-1 border-b-2 px-2 py-3 text-center font-medium sm:flex-none sm:px-5"
          :class="tab === name ? 'border-primary-700 text-primary-800 dark:border-primary-400 dark:text-primary-300' : 'border-transparent text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'"
          :aria-current="tab === name ? 'page' : undefined">
          {{ $t(`editor.tabs.${name}`) }}
        </NuxtLink>
      </nav>

      <!-- Transactions -->
      <div v-if="tab === 'transactions'" class="mt-6 pb-20 sm:pb-0">
        <div class="flex flex-wrap gap-3">
          <input v-model="search" type="search" class="field min-w-0 basis-full sm:flex-1 sm:basis-40" :placeholder="$t('editor.search')" :aria-label="$t('editor.search')">
          <select v-model="typeFilter" class="field w-auto min-w-0 flex-1 pr-10 sm:flex-none" :aria-label="$t('transaction.type')">
            <option value="">{{ $t('editor.allTypes') }}</option>
            <option v-for="type in usedTypes" :key="type" :value="type">{{ $t(`transaction.types.${type}`) }}</option>
          </select>
          <button type="button" class="btn btn-secondary" @click="importing = true">
            <ArrowUpTrayIcon class="size-5" aria-hidden="true" />
            {{ $t('editor.importShort') }}
          </button>
          <button type="button" class="btn btn-primary hidden sm:inline-flex" @click="openTransaction(null)">
            <PlusIcon class="size-5" aria-hidden="true" />
            {{ $t('transaction.new') }}
          </button>
        </div>

        <p v-if="!filtered.length" class="panel mt-4 p-6 text-gray-700 dark:text-gray-300">
          {{ $t(transactions.length ? 'editor.noMatches' : 'editor.noTransactions') }}
        </p>
        <ul v-else class="panel mt-4 divide-y divide-gray-200 dark:divide-gray-700">
          <li v-for="transaction in filtered.slice(0, visible)" :key="transaction.id">
            <button type="button" class="w-full px-4 py-3 hover:bg-gray-50 sm:px-6 dark:hover:bg-gray-700/40" @click="openTransaction(transaction)">
              <PortfolioTransactionRow :transaction="transaction" />
            </button>
          </li>
        </ul>
        <button v-if="filtered.length > visible" type="button" class="btn btn-secondary mt-4 w-full" @click="visible += 50">
          {{ $t('editor.showMore', { count: filtered.length - visible }) }}
        </button>

        <div class="fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:hidden dark:border-gray-700 dark:bg-gray-800">
          <button type="button" class="btn btn-primary w-full" @click="openTransaction(null)">
            <PlusIcon class="size-5" aria-hidden="true" />
            {{ $t('transaction.new') }}
          </button>
        </div>
      </div>

      <!-- Holdings -->
      <div v-else-if="tab === 'holdings'" class="mt-6">
        <p class="max-w-prose text-gray-700 dark:text-gray-300">{{ $t('editor.holdingsHelp') }}</p>
        <ul v-if="portfolio.holdings.length" class="panel mt-4 divide-y divide-gray-200 dark:divide-gray-700">
          <li v-for="holding in portfolio.holdings" :key="holding.id">
            <button type="button" class="flex w-full items-start justify-between gap-4 px-4 py-3 text-left tabular-nums hover:bg-gray-50 sm:px-6 dark:hover:bg-gray-700/40"
              @click="editingHolding = holding">
              <span class="min-w-0">
                <span class="block truncate font-medium text-gray-900 dark:text-white">{{ holding.instrumentName || holding.symbol }}</span>
                <span class="block text-sm text-gray-600 dark:text-gray-400">{{ holding.symbol }}<template v-if="!holding.currentPrice">, {{ $t('editor.noPrice') }}</template></span>
              </span>
              <span class="shrink-0 text-right">
                <span class="block text-gray-900 dark:text-white">{{ $t('editor.shareCount', { count: formatNumber(holding.quantity) }) }}</span>
                <span class="block text-sm text-gray-600 dark:text-gray-400">
                  {{ $t('portfolioPage.avgPrice') }} {{ formatNumber(holding.avgPrice, 2) }}<template v-if="holding.useManualAvgPrice"> ({{ $t('editor.manual') }})</template>
                </span>
              </span>
            </button>
          </li>
        </ul>
        <p v-else class="panel mt-4 p-6 text-gray-700 dark:text-gray-300">{{ $t('portfolioPage.noHoldingsToDisplay') }}</p>
        <div class="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" class="btn btn-secondary" :disabled="!!working" @click="run('recalculate', `${url}/recalculate-holdings`)">
            {{ $t(working === 'recalculate' ? 'editor.recalculating' : 'editor.recalculate') }}
          </button>
          <button type="button" class="btn btn-secondary" :disabled="!!working" @click="run('prices', '/api/market-data/trigger-update')">
            {{ $t(working === 'prices' ? 'editor.updatingPrices' : 'portfolioPage.updatePrices') }}
          </button>
          <p v-if="runMessage" role="status" class="text-sm text-gray-700 dark:text-gray-300">{{ runMessage }}</p>
        </div>
      </div>

      <PortfolioSettingsForm v-else :portfolio-id="id" class="mt-6" @saved="refresh" />

      <PortfolioTransactionSheet :open="transactionOpen" :portfolio-id="id" :currency="portfolio.currency" :securities="securities" :transaction="editingTransaction"
        @close="transactionOpen = false" @saved="refresh" />
      <PortfolioHoldingSheet :portfolio-id="id" :holding="editingHolding" @close="editingHolding = null" @saved="refresh" />
      <PortfolioImportSheet :open="importing" :portfolio-id="id" @close="importing = false" @saved="refresh" />
    </template>
  </div>
</template>

<script setup lang="ts">
import { ArrowUpTrayIcon, EyeIcon, PlusIcon } from '@heroicons/vue/24/outline'
import type { Holding, PortfolioDetails, Transaction } from '~/stores/portfolio'
import type { Security } from '~/components/Portfolio/TransactionSheet.vue'

definePageMeta({ middleware: ['admin-client'] })

const route = useRoute()
const localePath = useLocalePath()
const { t } = useI18n()
const { formatCurrency, formatNumber } = useCurrency()

const id = route.params.id as string
const url = `/api/portfolios/${id}`

const [{ data: portfolio, refresh: refreshPortfolio }, { data: transactionData, refresh: refreshTransactions }] = await Promise.all([
  useFetch<PortfolioDetails>(`${url}/enhanced`),
  useFetch<{ data: Transaction[] }>(`${url}/transactions`)
])
const refresh = () => Promise.all([refreshPortfolio(), refreshTransactions()])
const transactions = computed(() => transactionData.value?.data ?? [])

const tabs = ['transactions', 'holdings', 'settings'] as const
const tab = computed(() => tabs.find(name => name === route.query.tab) ?? 'transactions')

const money = (value: number) => formatCurrency(value, { decimals: 0, showCurrencySymbol: true, currency: portfolio.value?.currency })

// Every security the portfolio has ever traded, for the picker in the transaction form
const securities = computed<Security[]>(() => {
  const known = new Map<string, Security>()
  for (const { symbol, isin } of transactions.value) {
    if (symbol === 'CASH') continue
    const seen = known.get(symbol)
    if (seen) seen.isin ??= isin ?? null
    else known.set(symbol, { symbol, isin: isin ?? null, name: symbol, quantity: 0 })
  }
  for (const h of portfolio.value?.holdings ?? []) {
    known.set(h.symbol, { symbol: h.symbol, isin: h.isin ?? null, name: h.instrumentName || h.symbol, quantity: h.quantity })
  }
  return [...known.values()].sort((a, b) => a.name.localeCompare(b.name, 'nb'))
})

const search = ref('')
const typeFilter = ref('')
const visible = ref(50)
watch([search, typeFilter], () => { visible.value = 50 })

const usedTypes = computed(() => TRANSACTION_TYPES.filter(type => transactions.value.some(tx => tx.type === type)))
const filtered = computed(() => {
  const words = search.value.trim().toLowerCase()
  const names = new Map(securities.value.map(s => [s.symbol, s.name]))
  return transactions.value.filter(tx =>
    (!typeFilter.value || tx.type === typeFilter.value)
    && (!words || `${tx.symbol} ${names.get(tx.symbol) ?? ''} ${tx.notes ?? ''}`.toLowerCase().includes(words)))
})

const importing = ref(false)
const editingHolding = ref<Holding | null>(null)
const transactionOpen = ref(false)
const editingTransaction = ref<Transaction | null>(null)
function openTransaction(transaction: Transaction | null) {
  editingTransaction.value = transaction
  transactionOpen.value = true
}

const working = ref<'recalculate' | 'prices' | null>(null)
const runMessage = ref('')
async function run(job: 'recalculate' | 'prices', endpoint: string) {
  working.value = job
  runMessage.value = ''
  try {
    await $fetch<unknown>(endpoint, { method: 'POST', body: { portfolioId: id } })
    await refresh()
    runMessage.value = t('editor.updated')
  } catch {
    runMessage.value = t('messages.unknownError')
  } finally {
    working.value = null
  }
}

useHead({ title: () => portfolio.value?.name ?? t('portfolioPage.notFound') })
</script>
