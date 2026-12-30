<template>
  <div class="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-20">
    <h1 class="max-w-3xl text-4xl font-semibold tracking-tight text-balance text-gray-900 sm:text-6xl dark:text-white">{{ $t('homepage.title') }}</h1>
    <p class="mt-5 max-w-prose text-lg text-gray-700 dark:text-gray-300">{{ $t('homepage.intro') }}</p>

    <template v-if="portfolio">
      <dl class="mt-12 space-y-6 tabular-nums">
        <div v-for="row in ledger" :key="row.label">
          <div class="flex flex-wrap items-baseline justify-between gap-x-6">
            <dt class="text-lg text-gray-700 dark:text-gray-300">{{ row.label }}</dt>
            <dd class="text-3xl font-semibold tracking-tight text-gray-900 sm:text-5xl dark:text-white">{{ money(row.value) }}</dd>
          </div>
          <div class="mt-2 h-3 rounded-sm" :class="row.color" :style="{ width: `${row.width}%` }" aria-hidden="true" />
        </div>
      </dl>

      <PortfolioReturns :portfolio="portfolio" class="mt-12" />

      <NuxtLink :to="localePath(`/portfolio/${portfolio.id}`)" class="btn btn-primary mt-8 px-6 text-base">{{ $t('homepage.viewPortfolio') }}</NuxtLink>

      <div class="mt-16 grid gap-12 md:grid-cols-2">
        <section aria-labelledby="largest-heading">
          <h2 id="largest-heading" class="text-xl font-semibold text-gray-900 dark:text-white">{{ $t('homepage.largest') }}</h2>
          <ol class="mt-3 divide-y divide-gray-200 tabular-nums dark:divide-gray-700">
            <li v-for="holding in largest" :key="holding.id" class="flex items-start justify-between gap-4 py-3">
              <span class="min-w-0">
                <span class="block truncate font-medium text-gray-900 dark:text-white">{{ holding.instrumentName || holding.symbol }}</span>
                <span class="text-sm text-gray-600 dark:text-gray-400">{{ $t('homepage.ofShares', { percent: formatNumber(holdingValue(holding) / portfolio.marketValue * 100) }) }}</span>
              </span>
              <span class="shrink-0 font-medium" :class="changeClass(holding.regularMarketChangePercent ?? 0)">{{ formatPercentageChange(holding.regularMarketChangePercent ?? 0).value }}</span>
            </li>
          </ol>
        </section>

        <section aria-labelledby="trades-heading">
          <h2 id="trades-heading" class="text-xl font-semibold text-gray-900 dark:text-white">{{ $t('homepage.latestTrades') }}</h2>
          <ul class="mt-3 divide-y divide-gray-200 dark:divide-gray-700">
            <li v-for="trade in trades" :key="trade.id" class="py-3">
              <PortfolioTransactionRow :transaction="trade" />
            </li>
          </ul>
        </section>
      </div>
    </template>

    <section class="mt-16 border-t border-gray-200 pt-10 dark:border-gray-700" aria-labelledby="club-heading">
      <h2 id="club-heading" class="text-xl font-semibold text-gray-900 dark:text-white">{{ $t('homepage.club') }}</h2>
      <p class="mt-3 max-w-prose text-gray-700 dark:text-gray-300">{{ $t('homepage.clubText') }}</p>
      <div class="mt-5 flex flex-wrap gap-3">
        <NuxtLink :to="localePath('/about')" class="btn btn-secondary">{{ $t('homepage.aboutClub') }}</NuxtLink>
        <NuxtLink :to="localePath('/vedtekter')" class="btn btn-secondary">{{ $t('homepage.readArticles') }}</NuxtLink>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import type { Portfolio, PortfolioDetails, Transaction } from '~/stores/portfolio'

const localePath = useLocalePath()
const { t } = useI18n()
const { formatCurrency, formatNumber, formatPercentageChange } = useCurrency()

// The default portfolio comes first
const { data: id } = await useFetch('/api/public/portfolios', { key: 'main-portfolio', transform: (reply: { data: Portfolio[] }) => reply.data[0]?.id ?? null })
const url = `/api/portfolios/${id.value}`
const [{ data: portfolio }, { data: trades }] = await Promise.all([
  useFetch<PortfolioDetails>(`${url}/enhanced`, { immediate: !!id.value }),
  useFetch(`${url}/transactions`, {
    immediate: !!id.value,
    query: { limit: 150 },
    transform: (reply: { data: Transaction[] }) => reply.data.filter(tx => ['BUY', 'SELL'].includes(tx.type)).slice(0, 5)
  })
])

const money = (value: number) => formatCurrency(value, { decimals: 0, showCurrencySymbol: true, currency: portfolio.value?.currency })

const ledger = computed(() => {
  if (!portfolio.value) return []
  const { deposits, netDeposits, totalValue } = portfolio.value
  const rows = [
    { label: t('homepage.paidIn'), value: deposits, color: 'bg-gray-500' },
    { label: t('homepage.takenOut'), value: deposits - netDeposits, color: 'bg-primary-300 dark:bg-primary-200' },
    { label: t('homepage.worthToday'), value: totalValue, color: 'bg-primary-700 dark:bg-primary-500' }
  ]
  const longest = Math.max(...rows.map(row => row.value), 1)
  return rows.map(row => ({ ...row, width: row.value / longest * 100 }))
})
const largest = computed(() => [...portfolio.value?.holdings ?? []].sort((a, b) => holdingValue(b) - holdingValue(a)).slice(0, 5))

useHead({ meta: [{ name: 'description', content: () => t('homepage.intro') }] })
</script>
