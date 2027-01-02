<template>
  <div class="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8 print:max-w-none print:p-0">
    <div v-if="!data" class="py-24 text-center">
      <h1 class="text-2xl font-semibold text-gray-900 dark:text-white">{{ $t('year.notFound', { year }) }}</h1>
      <NuxtLink :to="portfolioPath" class="btn btn-secondary mt-6">{{ $t('year.back') }}</NuxtLink>
    </div>

    <article v-else class="space-y-10 tabular-nums print:space-y-5 print:text-sm">
      <header>
        <div class="flex items-start justify-between gap-4">
          <div>
            <NuxtLink :to="portfolioPath" class="text-gray-700 underline underline-offset-4 dark:text-gray-300 print:no-underline">{{ data.portfolioName }}</NuxtLink>
            <h1 class="mt-1 text-4xl font-semibold tracking-tight text-gray-900 sm:text-5xl dark:text-white">{{ $t('year.title', { year }) }}</h1>
          </div>
          <button type="button" class="btn btn-secondary shrink-0 print:hidden" @click="print">
            <PrinterIcon class="size-5" aria-hidden="true" />
            {{ $t('year.print') }}
          </button>
        </div>
        <p v-if="data.unverified" class="mt-4 max-w-prose border-l-4 border-brass-500 pl-3 text-gray-800 dark:text-gray-200">{{ $t('year.preliminary', { count: data.unverified }) }}</p>

        <dl class="mt-8 flex flex-wrap gap-x-16 gap-y-6">
          <div v-if="data.perShare">
            <dt class="text-gray-600 dark:text-gray-400">{{ $t('year.perShare') }}</dt>
            <dd class="text-4xl font-semibold tracking-tight text-gray-900 dark:text-white">{{ money(data.perShare) }}</dd>
            <dd class="text-sm text-gray-600 dark:text-gray-400">{{ $t('year.perShareWhen', { year }) }}</dd>
          </div>
          <div>
            <dt class="text-gray-600 dark:text-gray-400">{{ $t('year.return') }}</dt>
            <dd class="text-4xl font-semibold tracking-tight" :class="changeClass(data.percent)">
              <span v-if="data.estimated.length" class="mr-1 text-xl font-normal">{{ $t('returns.approximately') }}</span>{{ percent(data.percent) }}
            </dd>
            <dd class="text-sm text-gray-600 dark:text-gray-400">{{ $t('returns.index', { change: percent(data.index) }) }}</dd>
          </div>
          <div>
            <dt class="text-gray-600 dark:text-gray-400">{{ $t('year.dividends') }}</dt>
            <dd class="text-4xl font-semibold tracking-tight text-gray-900 dark:text-white">{{ money(dividends) }}</dd>
          </div>
        </dl>
      </header>

      <div class="grid gap-10 md:grid-cols-2 print:grid-cols-2 print:gap-8">
        <section v-for="ledger in ledgers" :key="ledger.title" class="break-inside-avoid">
          <h2 class="text-lg font-semibold text-gray-900 dark:text-white">{{ ledger.title }}</h2>
          <dl class="mt-2">
            <div v-for="line in ledger.lines" :key="line.label" class="flex justify-between gap-4 py-2 print:py-1"
              :class="line.sum ? 'border-t-2 border-gray-900 font-semibold text-gray-900 dark:border-gray-300 dark:text-white' : 'text-gray-800 dark:text-gray-200'">
              <dt>{{ line.label }}</dt>
              <dd class="shrink-0">{{ line.value }}</dd>
            </div>
          </dl>
          <p v-if="ledger.note" class="mt-2 text-sm text-gray-600 dark:text-gray-400">{{ ledger.note }}</p>
          <ClientOnly v-if="ledger.missingShares">
            <NuxtLink v-if="canManagePortfolios" :to="localePath({ path: `/admin/portfolios/${route.params.id}`, query: { tab: 'settings' } })" class="btn btn-secondary mt-3 print:hidden">{{ $t('year.addShares') }}</NuxtLink>
          </ClientOnly>
        </section>
      </div>

      <section aria-labelledby="companies-heading">
        <h2 id="companies-heading" class="text-lg font-semibold text-gray-900 dark:text-white">{{ $t('year.companies') }}</h2>
        <p class="mt-1 text-gray-600 dark:text-gray-400">{{ $t('year.companiesHelp') }}</p>
        <table class="mt-3 w-full text-right">
          <thead class="text-sm text-gray-600 dark:text-gray-400">
            <tr>
              <th scope="col" class="py-2 text-left font-normal">{{ $t('portfolioPage.company') }}</th>
              <th scope="col" class="hidden pl-4 font-normal sm:table-cell print:table-cell">{{ $t('year.price') }}</th>
              <th scope="col" class="hidden pl-4 font-normal sm:table-cell print:table-cell">{{ $t('year.dividends') }}</th>
              <th scope="col" class="pl-4 font-normal">{{ $t('portfolioPage.total') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-200 text-gray-900 dark:divide-gray-700 dark:text-gray-100">
            <tr v-for="company in companies" :key="company.symbol" class="break-inside-avoid">
              <th scope="row" class="w-full py-2 text-left font-normal print:py-1">
                {{ company.symbol === 'CASH' ? $t('year.noCompany') : company.name }}
                <span class="relative mt-1 block h-2" aria-hidden="true">
                  <span class="absolute inset-y-0 rounded-xs print:[print-color-adjust:exact]" :class="company.total < 0 ? 'bg-red-600 dark:bg-red-400' : 'bg-green-600 dark:bg-green-400'" :style="company.bar" />
                  <span class="absolute -inset-y-1 w-px bg-gray-500" :style="{ left: zero }" />
                </span>
                <span v-if="company.dividends" class="mt-1 block text-sm text-gray-600 sm:hidden dark:text-gray-400 print:hidden">{{ $t('year.priceAndDividends', { price: signed(company.price), dividends: signed(company.dividends) }) }}</span>
              </th>
              <td class="hidden pl-4 whitespace-nowrap sm:table-cell print:table-cell">{{ signed(company.price) }}</td>
              <td class="hidden pl-4 whitespace-nowrap sm:table-cell print:table-cell">{{ company.dividends ? signed(company.dividends) : '–' }}</td>
              <td class="pl-4 font-medium whitespace-nowrap" :class="changeClass(company.total)">{{ signed(company.total) }}</td>
            </tr>
            <tr v-if="Math.abs(data.other) >= 0.5">
              <th scope="row" class="py-2 text-left font-normal">{{ $t('year.other') }}</th>
              <td class="hidden sm:table-cell print:table-cell" /><td class="hidden sm:table-cell print:table-cell" />
              <td class="pl-4 font-medium whitespace-nowrap" :class="changeClass(data.other)">{{ signed(data.other) }}</td>
            </tr>
          </tbody>
          <!-- On paper a footer repeats on every page, so there it is printed as an ordinary row -->
          <tfoot class="print:table-row-group border-t-2 border-gray-900 font-semibold text-gray-900 dark:border-gray-300 dark:text-white">
            <tr>
              <th scope="row" class="py-2 text-left">{{ $t('year.gain') }}</th>
              <td class="hidden pl-4 whitespace-nowrap sm:table-cell print:table-cell">{{ signed(data.gain - dividends - data.other) }}</td>
              <td class="hidden pl-4 whitespace-nowrap sm:table-cell print:table-cell">{{ signed(dividends) }}</td>
              <td class="pl-4 whitespace-nowrap">{{ signed(data.gain) }}</td>
            </tr>
          </tfoot>
        </table>
      </section>

      <section v-if="data.trades.length" aria-labelledby="trades-heading" class="break-inside-avoid">
        <h2 id="trades-heading" class="text-lg font-semibold text-gray-900 dark:text-white">{{ $t('year.trades') }}</h2>
        <ul class="mt-2 divide-y divide-gray-200 dark:divide-gray-700">
          <li v-for="trade in data.trades" :key="trade.id" class="flex justify-between gap-4 py-2 text-gray-900 dark:text-gray-100 print:py-1">
            <span>
              {{ $t(`transaction.types.${trade.type}`) }} {{ trade.name }}
              <span class="block text-sm text-gray-600 dark:text-gray-400">{{ formatDate(trade.date, { timeZone: 'UTC' }) }}, {{ $t('transaction.sharesAt', { quantity: formatNumber(trade.quantity), price: formatNumber(trade.price, 2) }) }}</span>
            </span>
            <span class="shrink-0">{{ signed(trade.amount ?? 0) }}</span>
          </li>
        </ul>
      </section>

      <p class="max-w-prose text-sm text-gray-600 dark:text-gray-400">
        {{ $t('returns.explanation') }} {{ $t('returns.indexExplanation') }} {{ $t('year.onlyBroker') }}
        <template v-if="data.estimated.length">{{ $t('returns.estimated', { shares: [...new Set(data.estimated)].join(', ') }) }}</template>
      </p>
    </article>
  </div>
</template>

<script setup lang="ts">
import { PrinterIcon } from '@heroicons/vue/24/outline'

definePageMeta({ validate: route => /^\d{4}$/.test(String(route.params.year)) })

const route = useRoute()
const localePath = useLocalePath()
const { t } = useI18n()
const { canManagePortfolios } = useAuthorization()
const { formatCurrency, formatCurrencyChange, formatNumber, formatPercentageChange } = useCurrency()
const { formatDate } = useDateTime()

const year = String(route.params.year)
const portfolioPath = localePath(`/portfolio/${route.params.id}`)
const { data } = await useFetch(`/api/portfolios/${route.params.id}/years/${year}`)

const money = (value: number) => formatCurrency(value, { decimals: 0, showCurrencySymbol: true, currency: data.value?.currency })
const signed = (value: number) => formatCurrencyChange(value, data.value?.currency, { decimals: 0 }).value
const percent = (value: number) => formatPercentageChange(value, { decimals: 1 }).value
const print = () => window.print()

const dividends = computed(() => data.value?.companies.reduce((sum, company) => sum + company.dividends, 0) ?? 0)

const ledgers = computed(() => {
  const d = data.value
  if (!d) return []
  return [
    {
      title: t('year.moneyTitle'),
      lines: [
        { label: t('year.opening', { year: Number(year) - 1 }), value: money(d.opening) },
        { label: t('year.deposits'), value: signed(d.deposits) },
        { label: t('year.withdrawals'), value: signed(d.withdrawals) },
        { label: t('year.gain'), value: signed(d.gain) },
        { label: t('year.opening', { year }), value: money(d.closing), sum: true }
      ]
    },
    {
      title: t('year.perShareTitle'),
      lines: [
        { label: t('portfolioPage.breakdown.shares'), value: money(d.closing - d.cash) },
        { label: t('portfolioPage.breakdown.cash'), value: money(d.cash) },
        { label: t('year.tax'), value: signed(-d.tax) },
        { label: t('year.afterTax'), value: money(d.closing - d.tax), sum: true },
        ...d.shares && d.perShare
          ? [{ label: t('year.shares'), value: formatNumber(d.shares) }, { label: t('year.perShare'), value: money(d.perShare), sum: true }]
          : []
      ],
      note: d.shares
        ? t('year.taxHelp', { gain: money(d.unrealised), before: money(d.closing / d.shares) })
        : t('year.sharesMissing'),
      missingShares: !d.shares && d.year === lastFinishedYear() // the settings only have a field for that year
    }
  ]
})

// One scale for all bars, with room for the largest loss to the left of zero
const scale = computed(() => {
  const totals = data.value?.companies.map(company => company.price + company.dividends) ?? []
  const loss = -Math.min(0, ...totals)
  return { loss, width: loss + Math.max(0, ...totals) || 1 }
})
const zero = computed(() => `${scale.value.loss / scale.value.width * 100}%`)
const companies = computed(() => data.value?.companies.map((company) => {
  const total = company.price + company.dividends
  const { loss, width } = scale.value
  return { ...company, total, bar: { left: `${(loss + Math.min(0, total)) / width * 100}%`, width: `${Math.abs(total) / width * 100}%` } }
}) ?? [])

useHead({ title: () => t('year.title', { year }) })
</script>
