<template>
  <div class="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
    <div v-if="!portfolio" class="py-24 text-center">
      <h1 class="text-2xl font-semibold text-gray-900 dark:text-white">{{ $t('portfolioPage.notFound') }}</h1>
      <p class="mt-2 text-gray-600 dark:text-gray-400">{{ $t('portfolioPage.noAccess') }}</p>
      <NuxtLink :to="localePath('/portfolio')" class="btn btn-secondary mt-6">{{ $t('homepage.choosePortfolio') }}</NuxtLink>
    </div>

    <div v-else class="space-y-6">
      <header>
        <div class="flex items-start justify-between gap-4">
          <div>
            <h1 class="text-xl font-semibold text-gray-900 dark:text-white">{{ portfolio.name }}</h1>
            <p v-if="portfolio.description" class="text-gray-600 dark:text-gray-400">{{ portfolio.description }}</p>
          </div>
          <div class="flex shrink-0 gap-2">
            <ClientOnly>
              <NuxtLink v-if="canManagePortfolios" :to="localePath(`/admin/portfolios/${portfolio.id}`)" class="btn btn-secondary">
                <PencilSquareIcon class="size-5" aria-hidden="true" />
                {{ $t('common.edit') }}
              </NuxtLink>
            </ClientOnly>
            <button type="button" class="btn btn-secondary px-3" :aria-label="$t('portfolioPage.refreshData')" :disabled="refreshing" @click="refreshAll">
              <ArrowPathIcon class="size-5" :class="{ 'animate-spin': refreshing }" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div class="mt-6 flex flex-col gap-6 tabular-nums lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p class="text-gray-600 dark:text-gray-400">{{ $t('portfolioPage.totalValue') }}</p>
            <p class="text-4xl font-semibold tracking-tight text-gray-900 sm:text-6xl dark:text-white">{{ money(portfolio.totalValue) }}</p>
            <p v-if="portfolio.lastTradeTime" class="mt-2 text-sm text-gray-600 dark:text-gray-400">{{ $t('portfolioPage.pricesFrom', { time: formatDateTime(portfolio.lastTradeTime) }) }}</p>
          </div>

          <dl class="grid grid-cols-2 gap-x-6 gap-y-4 sm:flex sm:gap-x-12">
            <div class="col-span-2">
              <dt class="text-gray-600 dark:text-gray-400">{{ $t('portfolioPage.breakdown.cash') }}</dt>
              <dd class="text-xl font-semibold text-gray-900 dark:text-white">{{ money(portfolio.cashBalance) }}</dd>
              <dd v-if="portfolio.totalValue > 0" class="text-sm text-gray-600 dark:text-gray-400">
                {{ $t('portfolioPage.ofTotalValue', { percent: formatNumber(portfolio.cashBalance / portfolio.totalValue * 100) }) }}
              </dd>
            </div>
            <div>
              <dt class="text-gray-600 dark:text-gray-400">{{ $t('portfolioPage.totalReturn') }}</dt>
              <dd class="text-xl font-semibold" :class="changeClass(portfolio.totalReturn)">{{ change(portfolio.totalReturn) }}</dd>
              <dd v-if="portfolio.deposits > 0" class="text-sm text-gray-600 dark:text-gray-400">
                {{ $t('portfolioPage.ofDeposits', { percent: formatNumber(portfolio.totalReturn / portfolio.deposits * 100) }) }}
              </dd>
            </div>
            <div v-if="portfolio.athValue">
              <dt class="text-gray-600 dark:text-gray-400">{{ $t('portfolioPage.allTimeHigh') }}</dt>
              <dd class="text-xl font-semibold text-gray-900 dark:text-white">{{ money(portfolio.athValue) }}</dd>
              <dd class="text-sm text-gray-600 dark:text-gray-400">
                {{ formatDate(portfolio.athDate) }}
              </dd>
            </div>
          </dl>
        </div>
      </header>

      <PortfolioReturns :portfolio="portfolio" />

      <NuxtLink v-if="portfolio.returns.some(item => item.period === 'thisYear')" :to="localePath(`/portfolio/${portfolio.id}/${lastYear}`)" class="btn btn-secondary">
        <DocumentTextIcon class="size-5" aria-hidden="true" />
        {{ $t('year.link', { year: lastYear }) }}
      </NuxtLink>

      <PortfolioBreakdown :summary="portfolio" :currency="portfolio.currency" />

      <PortfolioDividends v-if="portfolio.dividendsPerYear.length" :summary="portfolio" :currency="portfolio.currency" />

      <PortfolioHoldingsTable :holdings="portfolio.holdings" />

      <section v-if="portfolio.holdings.length > 0" class="grid gap-6 md:grid-cols-3">
        <div v-for="list in movers" :key="list.title">
          <h2 class="text-lg font-semibold text-gray-900 dark:text-white">{{ list.title }}</h2>
          <p v-if="list.items.length === 0" class="mt-2 text-gray-600 dark:text-gray-400">{{ list.empty }}</p>
          <ol class="mt-2 divide-y divide-gray-200 tabular-nums dark:divide-gray-700">
            <li v-for="item in list.items" :key="item.id" class="flex justify-between gap-4 py-2">
              <span class="truncate text-gray-900 dark:text-white">{{ item.name }}</span>
              <span class="shrink-0 font-medium" :class="changeClass(item.tone)">{{ item.text }}</span>
            </li>
          </ol>
        </div>
      </section>

      <section ref="transactionsSection" aria-labelledby="transactions-heading">
        <h2 id="transactions-heading" class="mb-4 text-lg font-semibold text-gray-900 dark:text-white">{{ $t('editor.tabs.transactions') }}</h2>
        <PortfolioTransactionList :transactions="transactions?.data ?? []" :holdings="portfolio.holdings" :empty-text="$t('portfolioPage.noTransactionsFound')" :initial-count="10" />
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ArrowPathIcon, DocumentTextIcon, PencilSquareIcon } from '@heroicons/vue/24/outline'
import type { Holding, PortfolioDetails, Transaction } from '~/stores/portfolio'

const route = useRoute()
const localePath = useLocalePath()
const { t } = useI18n()
const { canManagePortfolios } = useAuthorization()
const { formatCurrency, formatCurrencyChange, formatNumber, formatPercentageChange } = useCurrency()
const { formatDate, formatDateTime } = useDateTime()

const url = `/api/portfolios/${route.params.id}`
const limit = ref<number | undefined>(10) // the full history is only fetched when the visitor scrolls down to it
const [{ data: portfolio, refresh: refreshPortfolio }, { data: transactions, refresh: refreshTransactions }] = await Promise.all([
  useFetch<PortfolioDetails>(`${url}/enhanced`),
  useFetch<{ data: Transaction[] }>(`${url}/transactions`, { query: { limit } })
])

const { stop } = useIntersectionObserver(useTemplateRef('transactionsSection'), ([entry]) => {
  if (!entry?.isIntersecting) return
  limit.value = undefined
  stop()
}, { rootMargin: '300px' })

const lastYear = lastFinishedYear()

const refreshing = ref(false)
async function refreshAll() {
  refreshing.value = true
  await Promise.all([refreshPortfolio(), refreshTransactions()])
  refreshing.value = false
}

// Ask for the time of the last change every 30 seconds, and fetch only when it moved
let lastChange: string | undefined
async function checkForUpdates() {
  if (document.hidden || !portfolio.value) return
  const latest = await $fetch<{ lastChange: string }>(`${url}/last-change`).catch(() => null) // offline: try again next time
  if (!latest) return
  if (lastChange && latest.lastChange !== lastChange) {
    const edited = portfolio.value.lastUpdated
    await refreshPortfolio()
    // Prices change every minute, but the long transaction list only when the portfolio is edited
    if (portfolio.value?.lastUpdated !== edited) await refreshTransactions()
  }
  lastChange = latest.lastChange
}
onMounted(checkForUpdates)
useIntervalFn(checkForUpdates, 30_000)
watch(useDocumentVisibility(), checkForUpdates)

const money = (value: number) => formatCurrency(value, { decimals: 0, showCurrencySymbol: true, currency: portfolio.value?.currency })
const change = (value: number) => formatCurrencyChange(value, portfolio.value?.currency, { decimals: 0 }).value

const movers = computed(() => {
  const holdings = portfolio.value?.holdings ?? []
  const today = (h: Holding) => h.regularMarketChangePercent ?? 0
  const volume = (h: Holding) => h.regularMarketVolume ?? 0
  const item = (h: Holding, text: string, tone = 0) => ({ id: h.id, name: h.instrumentName || h.symbol, text, tone })
  const moved = (list: Holding[]) => list.slice(0, 5).map(h => item(h, formatPercentageChange(today(h)).value, today(h)))

  return [
    {
      title: t('portfolioPage.winners'),
      empty: t('portfolioPage.noPositivePerformers'),
      items: moved(holdings.filter(h => today(h) > 0).sort((a, b) => today(b) - today(a)))
    },
    {
      title: t('portfolioPage.losers'),
      empty: t('portfolioPage.noNegativePerformers'),
      items: moved(holdings.filter(h => today(h) < 0).sort((a, b) => today(a) - today(b)))
    },
    {
      title: t('portfolioPage.mostTraded'),
      empty: t('portfolioPage.noTradingVolume'),
      items: holdings.filter(h => volume(h) > 0).sort((a, b) => volume(b) - volume(a)).slice(0, 5).map(h => item(h, formatNumber(volume(h))))
    }
  ]
})

useHead({
  title: () => portfolio.value?.name ?? t('portfolioPage.notFound'),
  meta: [{ name: 'description', content: () => portfolio.value?.description || t('common.managementDescription') }]
})
</script>
