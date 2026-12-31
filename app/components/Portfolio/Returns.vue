<template>
  <section aria-labelledby="returns-heading">
    <h2 id="returns-heading" class="text-lg font-semibold text-gray-900 dark:text-white">{{ $t('returns.title') }}</h2>
    <PortfolioDevelopmentChart v-if="points" class="mt-3" :points="points" :name="portfolio.name" />
    <div v-else class="h-80 sm:h-96" />

    <div class="mt-6 grid grid-cols-2 gap-x-6 gap-y-3 tabular-nums sm:grid-cols-3 lg:grid-cols-6">
      <component
        :is="item.period === 'today' ? 'div' : 'button'" v-for="item in portfolio.returns" :key="item.period"
        v-bind="item.period === 'today' ? {} : { type: 'button', 'aria-pressed': item.period === selected }"
        class="-mx-2 flex flex-col items-start border-t-2 px-2 pt-2 pb-3 text-left"
        :class="[
          item.value < 0 ? 'border-red-600 dark:border-red-400' : item.value > 0 ? 'border-green-600 dark:border-green-400' : 'border-gray-400',
          item.period === selected ? 'bg-primary-100 dark:bg-gray-800' : item.period !== 'today' && 'cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800/50'
        ]"
        @click="item.period !== 'today' && (selected = item.period)"
      >
        <span class="text-gray-700 dark:text-gray-300">{{ $t(`returns.${item.period === 'today' ? dayLabel(portfolio.holdings) : item.period}`) }}</span>
        <span class="text-2xl font-semibold tracking-tight" :class="changeClass(item.value)">
          <span v-if="item.estimated.length" class="mr-1 text-base font-normal">{{ $t('returns.approximately') }}</span>{{ formatPercentageChange(item.percent).value }}
        </span>
        <span class="text-sm text-gray-600 dark:text-gray-400">{{ formatCurrencyChange(item.value, portfolio.currency, { decimals: 0 }).value }}</span>
        <span v-if="item.index !== null" class="mt-1 text-sm text-gray-600 dark:text-gray-400">{{ $t('returns.index', { change: formatPercentageChange(item.index).value }) }}</span>
      </component>
    </div>
    <p class="mt-4 text-sm text-gray-600 dark:text-gray-400">
      {{ $t('returns.explanation') }}
      <template v-if="portfolio.returns.some(item => item.index !== null)">{{ $t('returns.indexExplanation') }}</template>
      <template v-if="estimated.length">{{ ' ' + $t('returns.estimated', { shares: estimated.join(', ') }) }}</template>
    </p>
  </section>
</template>

<script setup lang="ts">
import type { Development, PeriodReturn } from '~~/server/lib/returns'
import type { PortfolioDetails } from '~/stores/portfolio'

const props = defineProps<{ portfolio: PortfolioDetails }>()
const { formatCurrencyChange, formatPercentageChange } = useCurrency()

const estimated = computed(() => [...new Set(props.portfolio.returns.flatMap(item => item.estimated))])

const selected = ref<PeriodReturn['period']>('year')
// Edits and a new trading day change the earlier points; the last point always comes from the figures below the chart
const tradingDay = computed(() => props.portfolio.lastTradeTime ? new Date(props.portfolio.lastTradeTime).toLocaleDateString('sv-SE', { timeZone: 'Europe/Oslo' }) : '')
const { data: developments } = useFetch<Development[]>(`/api/portfolios/${props.portfolio.id}/developments`, { watch: [() => props.portfolio.lastUpdated, tradingDay] })
const points = computed(() => {
  const now = props.portfolio.returns.find(item => item.period === selected.value)
  const earlier = developments.value?.find(item => item.period === selected.value)?.points
  return now && earlier && [...earlier.filter(p => p.date < tradingDay.value), { date: tradingDay.value, portfolio: now.percent, index: now.index }]
})
</script>
