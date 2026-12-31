<template>
  <section class="panel" aria-labelledby="holdings-heading">
    <div class="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-6">
      <h2 id="holdings-heading" class="text-lg font-semibold text-gray-900 dark:text-white">{{ $t('portfolioPage.holdings') }}</h2>
      <label class="lg:hidden">
        <span class="sr-only">{{ $t('portfolioPage.sortLabel') }}</span>
        <select v-model="mobileSort" class="field pr-10 text-sm">
          <option v-for="(option, key) in mobileSorts" :key="key" :value="key">{{ $t(`portfolioPage.sortBy.${key}`) }}</option>
        </select>
      </label>
    </div>

    <p v-if="rows.length === 0" class="px-4 pb-6 text-gray-600 sm:px-6 dark:text-gray-400">{{ $t('portfolioPage.noHoldingsToDisplay') }}</p>

    <template v-else>
      <!-- Phones and tablets: tap a row for the details -->
      <ul class="divide-y divide-gray-200 border-t border-gray-200 tabular-nums lg:hidden dark:divide-gray-700 dark:border-gray-700">
        <li v-for="row in rows" :key="row.id">
          <button type="button" class="flex w-full items-center justify-between gap-3 px-4 py-3 text-left sm:px-6" :aria-expanded="expanded === row.id"
            @click="expanded = expanded === row.id ? null : row.id">
            <span class="min-w-0">
              <span class="block truncate font-medium text-gray-900 dark:text-white">{{ row.name }}</span>
              <span class="block text-sm text-gray-600 dark:text-gray-400">
                {{ $t(`returns.${dayLabel(holdings)}`) }} <span :class="changeClass(row.today)">{{ formatPercentageChange(row.today).value }}</span>
              </span>
            </span>
            <span class="shrink-0 text-right">
              <span class="block font-medium text-gray-900 dark:text-white">{{ formatNumber(row.value) }}</span>
              <span class="block text-sm" :class="changeClass(row.gain)">{{ formatPercentageChange(row.gainPercent, { decimals: 1 }).value }}</span>
            </span>
          </button>
          <dl v-if="expanded === row.id" class="grid grid-cols-2 gap-x-6 gap-y-2 bg-gray-50 px-4 py-3 text-sm sm:px-6 dark:bg-gray-900/50">
            <div v-for="detail in details(row)" :key="detail.label">
              <dt class="text-gray-600 dark:text-gray-400">{{ detail.label }}</dt>
              <dd class="font-medium" :class="detail.class ?? 'text-gray-900 dark:text-white'">{{ detail.value }}</dd>
            </div>
          </dl>
        </li>
        <li class="flex items-start justify-between gap-3 bg-gray-50 px-4 py-3 font-semibold text-gray-900 sm:px-6 dark:bg-gray-900/50 dark:text-white">
          <span>{{ $t('portfolioPage.total') }}</span>
          <span class="text-right">
            <span class="block">{{ formatNumber(totals.value) }}</span>
            <span class="block text-sm" :class="changeClass(totals.gain)">{{ signed(totals.gain) }}</span>
          </span>
        </li>
      </ul>

      <!-- Desktop -->
      <table class="hidden w-full text-sm tabular-nums lg:table">
        <thead class="border-y border-gray-200 text-gray-600 dark:border-gray-700 dark:text-gray-400">
          <tr>
            <th v-for="column in columns" :key="column.key" scope="col" class="px-3 py-1 font-medium first:pl-6 last:pr-6" :class="column.key === 'name' ? 'text-left' : 'text-right'"
              :aria-sort="sort.key === column.key ? (sort.descending ? 'descending' : 'ascending') : undefined">
              <button type="button" class="inline-flex items-center gap-1 py-2 hover:text-gray-900 dark:hover:text-white" :class="{ 'text-gray-900 dark:text-white': sort.key === column.key }"
                @click="toggleSort(column.key)">
                {{ column.label }}
                <component :is="sort.descending ? ChevronDownIcon : ChevronUpIcon" v-if="sort.key === column.key" class="size-4" aria-hidden="true" />
              </button>
            </th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100 text-right text-gray-900 dark:divide-gray-700 dark:text-gray-100">
          <tr v-for="row in rows" :key="row.id" class="hover:bg-gray-50 dark:hover:bg-gray-700/40">
            <th scope="row" class="max-w-64 px-3 py-2.5 pl-6 text-left font-normal">
              <span class="block truncate font-medium">{{ row.name }}</span>
              <span class="text-gray-600 dark:text-gray-400">{{ row.symbol }}</span>
            </th>
            <td class="px-3">{{ formatNumber(row.quantity) }}</td>
            <td class="px-3">{{ formatNumber(row.avgPrice, 2) }}</td>
            <td class="px-3">{{ row.price == null ? '–' : formatNumber(row.price, 2) }}</td>
            <td class="px-3" :class="changeClass(row.today)">{{ formatPercentageChange(row.today).value }}</td>
            <td class="px-3">{{ formatNumber(row.cost) }}</td>
            <td class="px-3 font-medium">{{ formatNumber(row.value) }}</td>
            <td class="px-3">{{ formatNumber(row.weight, 1) }} %</td>
            <td class="px-3 pr-6" :class="changeClass(row.gain)">
              <span class="block font-medium">{{ signed(row.gain) }}</span>
              <span>{{ formatPercentageChange(row.gainPercent, { decimals: 1 }).value }}</span>
            </td>
          </tr>
        </tbody>
        <tfoot class="border-t-2 border-gray-900 text-right font-semibold text-gray-900 dark:border-gray-300 dark:text-white">
          <tr>
            <th scope="row" class="py-3 pl-6 text-left">{{ $t('portfolioPage.total') }}</th>
            <td colspan="4" />
            <td class="px-3">{{ formatNumber(totals.cost) }}</td>
            <td class="px-3">{{ formatNumber(totals.value) }}</td>
            <td class="px-3">{{ formatNumber(100, 1) }} %</td>
            <td class="px-3 pr-6" :class="changeClass(totals.gain)">{{ signed(totals.gain) }}</td>
          </tr>
        </tfoot>
      </table>
    </template>
  </section>
</template>

<script setup lang="ts">
import { ChevronDownIcon, ChevronUpIcon } from '@heroicons/vue/20/solid'
import type { Holding } from '~/stores/portfolio'

const props = defineProps<{ holdings: Holding[] }>()

const { t } = useI18n()
const { formatNumber, formatPercentageChange } = useCurrency()

const unsorted = computed(() => {
  const total = props.holdings.reduce((sum, h) => sum + holdingValue(h), 0)
  return props.holdings.map(h => ({
    id: h.id,
    symbol: h.symbol,
    name: h.instrumentName || h.symbol,
    quantity: h.quantity,
    avgPrice: h.avgPrice,
    price: h.currentPrice ?? null,
    today: h.regularMarketChangePercent ?? null,
    cost: holdingCost(h),
    value: holdingValue(h),
    weight: total ? holdingValue(h) / total * 100 : 0,
    gain: holdingGain(h),
    gainPercent: holdingGainPercent(h)
  }))
})

type Row = typeof unsorted.value[number]
type SortKey = Exclude<keyof Row, 'id' | 'symbol'>

const totals = computed(() => ({
  cost: unsorted.value.reduce((sum, r) => sum + r.cost, 0),
  value: unsorted.value.reduce((sum, r) => sum + r.value, 0),
  gain: unsorted.value.reduce((sum, r) => sum + r.gain, 0)
}))

const sort = ref<{ key: SortKey, descending: boolean }>({ key: 'value', descending: true })
const expanded = ref<string | null>(null)

const rows = computed(() => {
  const { key, descending } = sort.value
  return [...unsorted.value].sort((a, b) => {
    const x = a[key]
    const y = b[key]
    // Holdings without a price go last whichever way the list is sorted
    if (x === null || y === null) return Number(x === null) - Number(y === null)
    const order = typeof x === 'string' ? x.localeCompare(String(y), 'nb') : x - Number(y)
    return descending ? -order : order
  })
})

const columns = computed<{ key: SortKey, label: string }[]>(() => [
  { key: 'name', label: t('portfolioPage.company') },
  { key: 'quantity', label: t('portfolioPage.quantity') },
  { key: 'avgPrice', label: t('portfolioPage.avgPrice') },
  { key: 'price', label: t('portfolioPage.currentPrice') },
  { key: 'today', label: t(`returns.${dayLabel(props.holdings)}`) },
  { key: 'cost', label: t('portfolioPage.cost') },
  { key: 'value', label: t('portfolioPage.marketValue') },
  { key: 'weight', label: t('portfolioPage.weight') },
  { key: 'gain', label: t('portfolioPage.gainLoss') }
])

function toggleSort(key: SortKey) {
  sort.value = { key, descending: sort.value.key === key ? !sort.value.descending : key !== 'name' }
}

const mobileSorts = {
  marketValueHighToLow: { key: 'value', descending: true },
  todayChangeBestFirst: { key: 'today', descending: true },
  todayChangeWorstFirst: { key: 'today', descending: false },
  gainLossBestFirst: { key: 'gain', descending: true },
  gainLossWorstFirst: { key: 'gain', descending: false },
  nameAZ: { key: 'name', descending: false }
} as const
type MobileSort = keyof typeof mobileSorts

const mobileSort = computed<MobileSort>({
  get: () => (Object.keys(mobileSorts) as MobileSort[]).find(k => mobileSorts[k].key === sort.value.key && mobileSorts[k].descending === sort.value.descending) ?? 'marketValueHighToLow',
  set: (key) => { sort.value = { ...mobileSorts[key] } }
})

const signed = (value: number) => (value > 0 ? '+' : '') + formatNumber(value)

const details = (row: Row): { label: string, value: string, class?: string }[] => [
  { label: t('portfolioPage.symbol'), value: row.symbol },
  { label: t('portfolioPage.weight'), value: `${formatNumber(row.weight, 1)} %` },
  { label: t('portfolioPage.quantity'), value: formatNumber(row.quantity) },
  { label: t('portfolioPage.currentPrice'), value: row.price == null ? '–' : formatNumber(row.price, 2) },
  { label: t('portfolioPage.avgPrice'), value: formatNumber(row.avgPrice, 2) },
  { label: t('portfolioPage.cost'), value: formatNumber(row.cost) },
  { label: t('portfolioPage.gainLoss'), value: signed(row.gain), class: changeClass(row.gain) }
]
</script>
