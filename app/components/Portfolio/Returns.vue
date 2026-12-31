<template>
  <section aria-labelledby="returns-heading">
    <h2 id="returns-heading" class="text-lg font-semibold text-gray-900 dark:text-white">{{ $t('returns.title') }}</h2>
    <dl class="mt-3 grid grid-cols-2 gap-x-6 gap-y-5 tabular-nums sm:grid-cols-3 lg:grid-cols-6">
      <div v-for="item in portfolio.returns" :key="item.period" class="border-t-2 pt-2" :class="item.value < 0 ? 'border-red-600 dark:border-red-400' : item.value > 0 ? 'border-green-600 dark:border-green-400' : 'border-gray-400'">
        <dt class="text-gray-700 dark:text-gray-300">{{ $t(`returns.${item.period === 'today' ? dayLabel(portfolio.holdings) : item.period}`) }}</dt>
        <dd class="text-2xl font-semibold tracking-tight" :class="changeClass(item.value)">
          <span v-if="item.estimated.length" class="mr-1 text-base font-normal">{{ $t('returns.approximately') }}</span>{{ formatPercentageChange(item.percent).value }}
        </dd>
        <dd class="text-sm text-gray-600 dark:text-gray-400">{{ formatCurrencyChange(item.value, portfolio.currency, { decimals: 0 }).value }}</dd>
      </div>
    </dl>
    <p class="mt-4 text-sm text-gray-600 dark:text-gray-400">
      {{ $t('returns.explanation') }}
      <template v-if="estimated.length">{{ $t('returns.estimated', { shares: estimated.join(', ') }) }}</template>
    </p>
  </section>
</template>

<script setup lang="ts">
import type { PortfolioDetails } from '~/stores/portfolio'

const props = defineProps<{ portfolio: PortfolioDetails }>()
const { formatCurrencyChange, formatPercentageChange } = useCurrency()

const estimated = computed(() => [...new Set(props.portfolio.returns.flatMap(item => item.estimated))])
</script>
