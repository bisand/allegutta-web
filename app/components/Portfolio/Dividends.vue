<template>
  <section aria-labelledby="dividends-heading">
    <h2 id="dividends-heading" class="text-lg font-semibold text-gray-900 dark:text-white">{{ $t('dividends.title') }}</h2>
    <p class="text-gray-600 dark:text-gray-400">
      {{ $t('dividends.total', { amount: money(summary.dividends), year: summary.dividendsPerYear[0]?.year }) }}
      <span class="lg:hidden" aria-hidden="true">{{ $t('dividends.thousands') }}</span>
      <template v-if="summary.dividendsPerYear.at(-1)?.year === thisYear">{{ ' ' + $t('dividends.soFar', { year: thisYear }) }}</template>
    </p>

    <ol class="mt-4 flex text-center text-xs tabular-nums sm:text-sm">
      <li v-for="{ year, amount } in summary.dividendsPerYear" :key="year" class="min-w-0 flex-1">
        <span class="sr-only">{{ year }}: {{ money(amount) }}</span>
        <div aria-hidden="true">
          <div class="flex h-48 flex-col items-center justify-end border-b border-gray-400 px-0.5 sm:h-56 sm:px-1 dark:border-gray-500">
            <span class="font-medium whitespace-nowrap text-gray-900 dark:text-white">
              <span class="lg:hidden">{{ formatNumber(amount / 1000) }}</span>
              <span class="hidden lg:inline">{{ formatNumber(amount) }}</span>
            </span>
            <div
              class="mt-1 w-full max-w-12 rounded-t-sm bg-primary-900 dark:bg-primary-200" :class="{ 'opacity-50': year === thisYear }"
              :style="{ height: `calc((100% - 1.5rem) * ${Math.max(0, amount) / highest})` }"
            />
          </div>
          <div class="mt-1 text-gray-600 dark:text-gray-400"><span class="sm:hidden">’{{ String(year).slice(2) }}</span><span class="hidden sm:inline">{{ year }}</span></div>
        </div>
      </li>
    </ol>
  </section>
</template>

<script setup lang="ts">
const props = defineProps<{ summary: PortfolioSummary, currency?: string }>()
const { formatCurrency, formatNumber } = useCurrency()

const money = (value: number) => formatCurrency(value, { decimals: 0, showCurrencySymbol: true, currency: props.currency })
const thisYear = lastFinishedYear() + 1
const highest = computed(() => Math.max(1, ...props.summary.dividendsPerYear.map(item => item.amount)))
</script>
