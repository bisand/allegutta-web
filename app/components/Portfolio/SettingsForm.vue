<template>
  <form v-if="portfolio" class="max-w-lg space-y-5" @submit.prevent="save">
    <div>
      <label class="field-label" for="settings-name">{{ $t('common.name') }}</label>
      <input id="settings-name" v-model.trim="form.name" class="field" type="text" required>
    </div>
    <div>
      <label class="field-label" for="settings-description">{{ $t('common.description') }}</label>
      <input id="settings-description" v-model.trim="form.description" class="field" type="text">
    </div>
    <div>
      <label class="field-label" for="settings-currency">{{ $t('portfolio.currency') }}</label>
      <select id="settings-currency" v-model="form.currency" class="field pr-10">
        <option v-for="code in ['NOK', 'SEK', 'DKK', 'EUR', 'GBP', 'USD']" :key="code">{{ code }}</option>
      </select>
      <p class="mt-1 text-sm text-gray-600 dark:text-gray-400">{{ $t('editor.currencyHelp') }}</p>
    </div>
    <label class="flex items-center gap-3 text-gray-900 dark:text-white">
      <input v-model="form.isDefault" type="checkbox" class="size-5 accent-primary-700">
      {{ $t('portfolio.setAsDefault') }}
    </label>
    <fieldset>
      <legend class="field-label">{{ $t('portfolioPage.allTimeHigh') }}</legend>
      <div class="grid grid-cols-2 gap-4">
        <input v-model="form.athValue" class="field" type="number" inputmode="decimal" step="any" min="0" :aria-label="$t('editor.highValue')">
        <UIDateTimePicker v-model="form.athDate" :show-formatted-preview="false" :aria-label="$t('editor.highDate')" />
      </div>
      <p class="mt-1 text-sm text-gray-600 dark:text-gray-400">{{ $t('editor.highHelp') }}</p>
    </fieldset>

    <div>
      <label class="field-label" for="settings-shares">{{ $t('year.sharesField', { year: lastYear }) }}</label>
      <input id="settings-shares" v-model="form.shares" class="field" type="number" inputmode="numeric" step="1" min="1">
      <p class="mt-1 text-sm text-gray-600 dark:text-gray-400">{{ $t('year.sharesFieldHelp') }}</p>
    </div>

    <p v-if="error" class="form-error" role="alert">{{ error }}</p>
    <div class="flex items-center gap-4">
      <button type="submit" class="btn btn-primary" :disabled="store.loading">{{ $t('common.save') }}</button>
      <p v-if="saved" role="status" class="text-sm text-gray-700 dark:text-gray-300">{{ $t('editor.saved') }}</p>
    </div>

    <div class="border-t border-gray-300 pt-5 dark:border-gray-700">
      <button type="button" class="btn btn-danger -ml-4" :disabled="store.loading || portfolio.isDefault" @click="remove">{{ $t('portfolio.deletePortfolio') }}</button>
      <p v-if="portfolio.isDefault" class="text-sm text-gray-600 dark:text-gray-400">{{ $t('editor.defaultNotDeletable') }}</p>
    </div>
  </form>
  <p v-else class="text-gray-700 dark:text-gray-300">{{ $t('common.loading') }}</p>
</template>

<script setup lang="ts">
const props = defineProps<{ portfolioId: string }>()
const emit = defineEmits<{ saved: [] }>()

const store = usePortfolioStore()
const localePath = useLocalePath()
const { t } = useI18n()

const portfolio = computed(() => store.portfolios.find(p => p.id === props.portfolioId))
const form = ref({ name: '', description: '', currency: 'NOK', isDefault: false, athValue: '' as number | '', athDate: null as string | null, shares: '' as number | '' })
const lastYear = lastFinishedYear()
const saved = ref(false)
const error = ref('')

watch(portfolio, (p) => {
  if (!p) return
  form.value = {
    name: p.name,
    description: p.description ?? '',
    currency: p.currency ?? 'NOK',
    isDefault: p.isDefault,
    athValue: p.athValue ?? '',
    athDate: p.athDate ?? null,
    shares: p.shareCounts?.[lastYear] ?? ''
  }
}, { immediate: true })

async function save() {
  saved.value = false
  error.value = ''
  try {
    const { shares, ...fields } = form.value
    const { [lastYear]: _, ...otherYears } = portfolio.value?.shareCounts ?? {}
    await store.updatePortfolio(props.portfolioId, {
      ...fields,
      athValue: fields.athValue === '' ? null : fields.athValue,
      shareCounts: shares === '' ? otherYears : { ...otherYears, [lastYear]: shares }
    })
    saved.value = true
    emit('saved')
  } catch {
    error.value = t('messages.saveError')
  }
}

async function remove() {
  if (!window.confirm(t('editor.confirmDeletePortfolio', { name: portfolio.value?.name }))) return
  try {
    await store.deletePortfolio(props.portfolioId)
    await navigateTo(localePath('/admin/portfolios'))
  } catch {
    error.value = t('messages.deleteError')
  }
}
</script>
