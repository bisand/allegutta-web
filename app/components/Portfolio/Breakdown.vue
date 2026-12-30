<template>
  <section class="panel p-4 sm:p-6" aria-labelledby="breakdown-heading">
    <h2 id="breakdown-heading" class="text-lg font-semibold text-gray-900 dark:text-white">{{ $t('portfolioPage.breakdown.title') }}</h2>

    <div v-for="split in splits" :key="split.label" class="mt-4 not-last:mb-8">
      <div class="flex h-4 gap-0.5 overflow-hidden rounded-sm" aria-hidden="true">
        <div v-for="part in split.parts" :key="part.label" :class="part.color" :style="{ flexGrow: Math.max(part.amount, 0), flexBasis: 0 }" />
      </div>

      <dl class="mt-3 grid grid-cols-2 gap-x-6 gap-y-4 tabular-nums md:grid-cols-4" :aria-label="split.label">
        <div v-for="part in split.parts" :key="part.label" class="flex flex-col">
          <dt class="flex gap-2 text-gray-700 dark:text-gray-300">
            <span class="mt-1.5 size-3 shrink-0 rounded-xs" :class="part.color" aria-hidden="true" />
            {{ part.label }}
          </dt>
          <dd class="mt-auto pl-5 text-xl font-semibold text-gray-900 dark:text-white">{{ percent(part.amount) }}</dd>
          <dd class="pl-5 text-sm text-gray-600 dark:text-gray-400">{{ formatCurrency(part.amount, { decimals: 0, showCurrencySymbol: true, currency }) }}</dd>
        </div>
      </dl>
    </div>
  </section>
</template>

<script setup lang="ts">
const props = defineProps<{ summary: PortfolioSummary, currency?: string }>()
const { t } = useI18n()
const { formatCurrency, formatNumber } = useCurrency()

const percent = (amount: number) => `${formatNumber(props.summary.totalValue ? amount / props.summary.totalValue * 100 : 0)} %`

const splits = computed(() => [
  {
    label: t('portfolioPage.breakdown.from'),
    // Gray is what the members put in; blue is what it has earned
    parts: [
      { label: t('portfolioPage.breakdown.netDeposits'), amount: props.summary.netDeposits, color: 'bg-gray-400 dark:bg-gray-500' },
      { label: t('portfolioPage.breakdown.dividends'), amount: props.summary.dividends, color: 'bg-primary-900 dark:bg-primary-200' },
      { label: t('portfolioPage.breakdown.realised'), amount: props.summary.realised, color: 'bg-primary-600 dark:bg-primary-400' },
      { label: t('portfolioPage.breakdown.unrealised'), amount: props.summary.unrealised, color: 'bg-primary-300 dark:bg-primary-700' }
    ]
  },
  {
    label: t('portfolioPage.breakdown.now'),
    parts: [
      { label: t('portfolioPage.breakdown.shares'), amount: props.summary.marketValue, color: 'bg-teal-700 dark:bg-teal-600' },
      { label: t('portfolioPage.breakdown.cash'), amount: props.summary.cashBalance, color: 'bg-teal-300 dark:bg-teal-200' }
    ]
  }
])
</script>
