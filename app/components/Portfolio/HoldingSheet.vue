<template>
  <UISheet :open="!!holding" :title="shown?.instrumentName || shown?.symbol || ''" :dirty="dirty" @close="emit('close')" @submit="save">
    <div>
      <label class="field-label" for="holding-name">{{ $t('common.name') }}</label>
      <input id="holding-name" v-model.trim="form.name" class="field" type="text" :disabled="!form.isin">
    </div>
    <div class="grid grid-cols-2 gap-4">
      <div>
        <label class="field-label" for="holding-symbol">{{ $t('transaction.symbol') }}</label>
        <input id="holding-symbol" v-model.trim="form.symbol" class="field uppercase" type="text" autocapitalize="characters" autocomplete="off" maxlength="50" required>
      </div>
      <div>
        <label class="field-label" for="holding-yahoo">{{ $t('editor.yahooSymbol') }}</label>
        <input id="holding-yahoo" v-model.trim="form.yahoo" class="field uppercase" type="text" autocapitalize="characters" autocomplete="off" maxlength="20" placeholder="DNB.OL" :disabled="!form.isin">
      </div>
    </div>
    <p class="-mt-3 text-sm text-gray-600 dark:text-gray-400">{{ $t('editor.yahooHelp') }}</p>
    <div>
      <label class="field-label" for="holding-isin">ISIN</label>
      <input id="holding-isin" v-model.trim="form.isin" class="field uppercase" type="text" autocapitalize="characters" autocomplete="off" pattern="[A-Za-z]{2}[A-Za-z0-9]{9}[0-9]"
        :title="$t('transaction.isinHelp')" :required="!!shown?.isin">
    </div>

    <fieldset class="space-y-3">
      <legend class="field-label">{{ $t('editor.avgPrice') }}</legend>
      <label class="flex items-center gap-3 text-gray-900 dark:text-white">
        <input v-model="form.manual" type="radio" name="gav" :value="false" class="size-5 accent-primary-700">
        {{ $t('editor.avgPriceCalculated') }}
      </label>
      <label class="flex items-center gap-3 text-gray-900 dark:text-white">
        <input v-model="form.manual" type="radio" name="gav" :value="true" class="size-5 accent-primary-700">
        {{ $t('editor.avgPriceManual') }}
      </label>
      <template v-if="form.manual">
        <div>
          <label class="field-label" for="holding-gav">{{ $t('editor.avgPriceValue') }}</label>
          <input id="holding-gav" v-model="form.avgPrice" class="field" type="number" inputmode="decimal" step="any" min="0.0001" required>
        </div>
        <div>
          <label class="field-label" for="holding-reason">{{ $t('editor.avgPriceReason') }}</label>
          <input id="holding-reason" v-model.trim="form.reason" class="field" type="text" minlength="10" maxlength="500" required>
        </div>
      </template>
    </fieldset>

    <p v-if="error" class="form-error" role="alert">{{ error }}</p>

    <template #actions>
      <button type="submit" class="btn btn-primary ml-auto" :disabled="saving || !dirty">{{ $t(saving ? 'editor.saving' : 'common.save') }}</button>
    </template>
  </UISheet>
</template>

<script setup lang="ts">
import type { Holding } from '~/stores/portfolio'

const props = defineProps<{ portfolioId: string, holding: Holding | null }>()
const emit = defineEmits<{ close: [], saved: [] }>()
const { t } = useI18n()

const shown = ref<Holding | null>(null) // keeps the content while the sheet slides out
const form = ref({ name: '', symbol: '', yahoo: '', isin: '', manual: false, avgPrice: '' as number | '', reason: '' })
const initial = ref('')
const saving = ref(false)
const error = ref('')

watch(() => props.holding, (h) => {
  if (!h) return
  shown.value = h
  error.value = ''
  form.value = {
    name: h.instrumentName ?? '',
    symbol: h.symbol,
    yahoo: h.symbolYahoo ?? '',
    isin: h.isin ?? '',
    manual: h.useManualAvgPrice,
    avgPrice: h.useManualAvgPrice ? h.manualAvgPrice ?? '' : '',
    reason: h.manualAvgPriceReason ?? ''
  }
  initial.value = JSON.stringify(form.value)
})

const dirty = computed(() => JSON.stringify(form.value) !== initial.value)

async function save() {
  const h = props.holding
  if (!h) return
  saving.value = true
  error.value = ''
  const f = form.value
  const symbol = f.symbol.toUpperCase()
  const isin = f.isin.toUpperCase() || null
  const url = `/api/portfolios/${props.portfolioId}`
  const moved = symbol !== h.symbol || isin !== (h.isin ?? null)
  try {
    if (moved) {
      await $fetch(`${url}/holdings/${encodeURIComponent(h.id)}`, { method: 'PUT', body: { symbol, isin, currency: h.currency } })
    }
    if (isin && (moved || f.name !== (h.instrumentName ?? '') || f.yahoo !== (h.symbolYahoo ?? ''))) {
      await $fetch(`${url}/market-data/${isin}`, { method: 'PUT', body: { symbol, symbolYahoo: f.yahoo.toUpperCase() || null, longName: f.name || null } })
    }
    if (f.manual !== h.useManualAvgPrice || (f.manual && (f.avgPrice !== h.manualAvgPrice || f.reason !== h.manualAvgPriceReason))) {
      await $fetch(`${url}/holdings/${encodeURIComponent(symbol)}/manual-gav`, {
        method: 'PATCH',
        body: f.manual ? { useManualAvgPrice: true, manualAvgPrice: Number(f.avgPrice), reason: f.reason } : { useManualAvgPrice: false }
      })
    }
    emit('close')
  } catch (e) {
    error.value = t((e as { statusCode?: number }).statusCode === 409 ? 'editor.tickerTaken' : 'messages.saveError')
  } finally {
    saving.value = false
    emit('saved') // also after an error: an earlier step may have been stored
  }
}
</script>
