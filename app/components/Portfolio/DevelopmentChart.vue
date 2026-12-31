<template>
  <div>
    <div class="flex flex-wrap items-baseline gap-x-6 gap-y-1 tabular-nums">
      <p class="flex items-baseline gap-2 text-gray-700 dark:text-gray-300">
        <span class="h-0.5 w-4 self-center bg-primary-600 dark:bg-primary-500" aria-hidden="true" />
        {{ name }} <strong class="font-semibold text-gray-900 dark:text-white">{{ percent(shown?.portfolio) }}</strong>
      </p>
      <label v-if="hasIndex" class="flex cursor-pointer items-baseline gap-2 text-gray-700 dark:text-gray-300">
        <input v-model="showIndex" type="checkbox" class="size-4 self-center">
        <span class="h-0.5 w-4 self-center bg-brass-600 dark:bg-brass-500" aria-hidden="true" />
        {{ $t('returns.indexName') }} <strong class="font-semibold text-gray-900 dark:text-white">{{ percent(shown?.index) }}</strong>
      </label>
      <p class="text-sm text-gray-600 sm:ml-auto dark:text-gray-400">{{ shown ? formatDate(shown.date, { timeZone: 'UTC' }) : '' }}</p>
    </div>

    <p v-if="points.length < 2" class="flex h-56 items-center justify-center text-gray-600 sm:h-72 dark:text-gray-400">{{ $t('returns.noTradingDays') }}</p>
    <div v-else class="mt-4 pr-14 text-sm text-gray-600 tabular-nums dark:text-gray-400">
      <div
        ref="plot" class="relative h-56 cursor-crosshair touch-pan-y sm:h-72" role="slider" tabindex="0" :aria-label="$t('returns.chart')"
        aria-valuemin="0" :aria-valuemax="points.length - 1" :aria-valuenow="active ?? points.length - 1" :aria-valuetext="description"
        @pointermove="point" @pointerdown="point" @pointerleave="active = undefined" @blur="active = undefined" @keydown="move"
      >
        <template v-for="tick in scale.ticks" :key="tick">
          <div class="absolute inset-x-0 border-t" :class="tick === 0 ? 'border-gray-400 dark:border-gray-500' : 'border-gray-200 dark:border-gray-700'" :style="{ top: `${y(tick)}%` }" />
          <span class="absolute left-full -translate-y-1/2 pl-2 whitespace-nowrap" :style="{ top: `${y(tick)}%` }">{{ formatPercentageChange(tick, { decimals: scale.decimals }).value }}</span>
        </template>
        <svg class="absolute inset-0 size-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
          <path v-for="line in lines" :key="line.key" :d="line.path" :class="line.stroke" vector-effect="non-scaling-stroke" />
        </svg>
        <template v-if="active !== undefined && shown">
          <div class="absolute inset-y-0 border-l border-gray-500" :style="{ left: `${x(shown)}%` }" />
          <template v-for="line in lines" :key="line.key">
            <div v-if="shown[line.key] !== null" class="absolute size-2.5 -translate-1/2 rounded-full ring-2 ring-gray-50 dark:ring-gray-900" :class="line.fill" :style="{ left: `${x(shown)}%`, top: `${y(shown[line.key]!)}%` }" />
          </template>
        </template>
      </div>
      <div class="mt-2 flex justify-between" aria-hidden="true">
        <span v-for="date in dates" :key="date">{{ formatDate(date, { timeZone: 'UTC', ...(long ? { day: undefined } : { year: undefined }) }) }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Development } from '~~/server/lib/returns'

type Point = Development['points'][number]
const props = defineProps<{ points: Point[], name: string }>()
const { t } = useI18n()
const { formatPercentageChange } = useCurrency()
const { formatDate } = useDateTime()

const hasIndex = computed(() => props.points.some(p => p.index !== null))
const showIndex = ref(true)
const lines = computed(() => ([
  { key: 'index', stroke: 'stroke-brass-600 dark:stroke-brass-500', fill: 'bg-brass-600 dark:bg-brass-500' },
  { key: 'portfolio', stroke: 'stroke-primary-600 dark:stroke-primary-500', fill: 'bg-primary-600 dark:bg-primary-500' }
] as const).filter(line => line.key === 'portfolio' || (hasIndex.value && showIndex.value)).map(line => ({
  ...line,
  path: 'M' + props.points.filter(p => p[line.key] !== null).map(p => `${x(p).toFixed(2)},${y(p[line.key]!).toFixed(2)}`).join('L')
})))

// Round steps, with zero always in view
const scale = computed(() => {
  const values = props.points.flatMap(p => [p.portfolio, showIndex.value ? p.index ?? 0 : 0])
  const low = Math.min(0, ...values)
  const high = Math.max(0, ...values)
  const rough = (high - low || 1) / 4
  const magnitude = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 5, 10].find(n => n * magnitude >= rough)! * magnitude
  const first = Math.ceil(low / step)
  const last = Math.floor(high / step)
  return {
    low,
    height: high - low || 1,
    ticks: Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step),
    decimals: Math.max(0, -Math.floor(Math.log10(step)))
  }
})
const y = (value: number) => 100 - (value - scale.value.low) / scale.value.height * 100

const start = computed(() => Date.parse(props.points[0]!.date))
const length = computed(() => Date.parse(props.points.at(-1)!.date) - start.value)
const x = (p: Point) => (Date.parse(p.date) - start.value) / length.value * 100
const long = computed(() => length.value > 100 * 24 * 60 * 60_000)
const dates = computed(() => [0, 1, 2, 3].map(i => new Date(start.value + length.value * i / 3).toISOString()))

const active = ref<number>()
watch(() => props.points, () => active.value = undefined)
const shown = computed(() => props.points[active.value ?? props.points.length - 1])
const percent = (value?: number | null) => value == null ? '' : formatPercentageChange(value).value
const description = computed(() => shown.value && [
  formatDate(shown.value.date, { timeZone: 'UTC' }),
  `${props.name} ${percent(shown.value.portfolio)}`,
  ...(hasIndex.value && showIndex.value ? [`${t('returns.indexName')} ${percent(shown.value.index)}`] : [])
].join(', '))

const plot = useTemplateRef('plot')
function point(event: PointerEvent) {
  const { left, width } = plot.value!.getBoundingClientRect()
  const position = (event.clientX - left) / width * 100
  active.value = props.points.reduce((best, p, i) => Math.abs(x(p) - position) < Math.abs(x(props.points[best]!) - position) ? i : best, 0)
}
function move(event: KeyboardEvent) {
  const last = props.points.length - 1
  const now = active.value ?? last
  const next = { ArrowLeft: now - 1, ArrowDown: now - 1, ArrowRight: now + 1, ArrowUp: now + 1, Home: 0, End: last }[event.key]
  if (next === undefined) return
  event.preventDefault()
  active.value = Math.min(last, Math.max(0, next))
}
</script>
