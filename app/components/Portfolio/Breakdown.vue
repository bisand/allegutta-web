<template>
  <section class="panel p-4 sm:p-6" aria-labelledby="breakdown-heading">
    <h2 id="breakdown-heading" class="text-lg font-semibold text-gray-900 dark:text-white">{{ $t('portfolioPage.breakdown.title') }}</h2>

    <div class="mt-4 flex h-4 gap-0.5 overflow-hidden rounded-sm" aria-hidden="true">
      <div v-for="source in sources" :key="source.key" :class="source.color" :style="{ flexGrow: Math.max(source.amount, 0), flexBasis: 0 }" />
    </div>

    <div class="mt-4 grid gap-x-12 gap-y-6 md:grid-cols-[3fr_2fr]">
      <div>
        <h3 class="pb-1 font-medium text-gray-900 dark:text-white">{{ $t('portfolioPage.breakdown.from') }}</h3>
        <dl class="tabular-nums">
          <div v-for="source in sources" :key="source.key" class="flex items-baseline justify-between gap-4 py-1.5">
            <dt class="flex items-baseline gap-2 text-gray-700 dark:text-gray-300">
              <span class="size-3 shrink-0 self-center rounded-xs" :class="source.color" aria-hidden="true" />
              {{ $t(`portfolioPage.breakdown.${source.key}`) }}
            </dt>
            <dd class="whitespace-nowrap font-medium text-gray-900 dark:text-white">{{ money(source.amount) }}</dd>
          </div>
          <div class="mt-1 flex items-baseline justify-between gap-4 border-t-2 border-gray-900 pt-2 font-semibold text-gray-900 dark:border-gray-300 dark:text-white">
            <dt>{{ $t('portfolioPage.totalValue') }}</dt>
            <dd class="whitespace-nowrap">{{ money(summary.totalValue) }}</dd>
          </div>
        </dl>
      </div>

      <div>
        <h3 class="pb-1 font-medium text-gray-900 dark:text-white">{{ $t('portfolioPage.breakdown.now') }}</h3>
        <dl class="tabular-nums">
          <div class="flex items-baseline justify-between gap-4 py-1.5">
            <dt class="text-gray-700 dark:text-gray-300">{{ $t('portfolioPage.breakdown.shares') }}</dt>
            <dd class="whitespace-nowrap font-medium text-gray-900 dark:text-white">{{ money(summary.marketValue) }}</dd>
          </div>
          <div class="flex items-baseline justify-between gap-4 py-1.5">
            <dt class="text-gray-700 dark:text-gray-300">{{ $t('portfolioPage.cashBalance') }}</dt>
            <dd class="whitespace-nowrap font-medium text-gray-900 dark:text-white">{{ money(summary.cashBalance) }}</dd>
          </div>
          <div class="mt-1 flex items-baseline justify-between gap-4 border-t-2 border-gray-900 pt-2 font-semibold text-gray-900 dark:border-gray-300 dark:text-white">
            <dt>{{ $t('portfolioPage.totalValue') }}</dt>
            <dd class="whitespace-nowrap">{{ money(summary.totalValue) }}</dd>
          </div>
        </dl>
      </div>
    </div>

    <p class="mt-4 max-w-prose text-sm text-gray-600 dark:text-gray-400">{{ $t('portfolioPage.breakdown.note') }}</p>
  </section>
</template>

<script setup lang="ts">
const props = defineProps<{ summary: PortfolioSummary }>()
const { formatNumber } = useCurrency()

const money = (value: number) => formatNumber(value)

// Gray is what the members put in; blue is what it has earned
const sources = computed(() => [
  { key: 'netDeposits', amount: props.summary.netDeposits, color: 'bg-gray-400 dark:bg-gray-500' },
  { key: 'dividends', amount: props.summary.dividends, color: 'bg-primary-900 dark:bg-primary-200' },
  { key: 'realised', amount: props.summary.realised, color: 'bg-primary-600 dark:bg-primary-400' },
  { key: 'unrealised', amount: props.summary.unrealised, color: 'bg-primary-300 dark:bg-primary-700' }
])
</script>
