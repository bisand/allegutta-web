<template>
  <UISheet :open="open" :title="$t('portfolioPage.importTransactions')" @close="emit('close')" @submit="submit">
    <div v-if="result" role="status" class="space-y-2 text-gray-900 dark:text-white">
      <p class="font-medium">{{ $t('editor.import.done', { imported: result.imported, skipped: result.skipped }) }}</p>
      <p v-if="result.matched">{{ $t('editor.import.matched', { count: result.matched }) }}</p>
      <template v-if="result.errors.length">
        <p>{{ $t('editor.import.errors') }}</p>
        <ul class="list-disc space-y-1 pl-5 text-sm text-red-700 dark:text-red-400">
          <li v-for="line in result.errors" :key="line">{{ line }}</li>
        </ul>
      </template>
    </div>

    <template v-else>
      <div>
        <label class="field-label" for="import-file">{{ $t('editor.import.file') }}</label>
        <input id="import-file" type="file" accept=".csv,.txt" required
          class="block w-full text-sm text-gray-700 file:mr-4 file:min-h-11 file:rounded-md file:border-0 file:bg-primary-700 file:px-4 file:font-medium file:text-white dark:text-gray-300"
          @change="readFile">
        <p class="mt-2 text-sm text-gray-600 dark:text-gray-400">{{ $t('editor.import.help') }}</p>
      </div>
      <div v-if="preview.length">
        <p class="font-medium text-gray-900 dark:text-white">{{ $t('editor.import.found', { count: preview.length }) }}</p>
        <ul class="mt-2 divide-y divide-gray-200 text-sm tabular-nums text-gray-700 dark:divide-gray-700 dark:text-gray-300">
          <li v-for="(row, index) in preview.slice(0, 5)" :key="index" class="flex justify-between gap-4 py-2">
            <span class="truncate">{{ row.Bokføringsdag }} {{ row.Transaksjonstype }} {{ row.Verdipapir }}</span>
            <span class="shrink-0">{{ row.Beløp }}</span>
          </li>
        </ul>
      </div>
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
    </template>

    <template #actions>
      <button type="submit" class="btn btn-primary ml-auto" :disabled="importing || (!result && !preview.length)">
        {{ result ? $t('common.close') : $t(importing ? 'editor.import.running' : 'editor.import.run') }}
      </button>
    </template>
  </UISheet>
</template>

<script setup lang="ts">
const props = defineProps<{ open: boolean, portfolioId: string }>()
const emit = defineEmits<{ close: [], saved: [] }>()
const { t } = useI18n()

const csvData = ref('')
const preview = ref<Record<string, string>[]>([])
const result = ref<{ imported: number, matched: number, skipped: number, errors: string[] } | null>(null)
const importing = ref(false)
const error = ref('')

watch(() => props.open, (open) => {
  if (!open) return
  csvData.value = ''
  preview.value = []
  result.value = null
  error.value = ''
})

function readFile(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  const reader = new FileReader() // honours the byte order mark, so UTF-16 exports work too
  reader.onload = () => {
    csvData.value = String(reader.result)
    const [head = '', ...lines] = csvData.value.split('\n').filter(line => line.trim())
    const headers = parseCSVLine(head)
    const valid = headers.includes('Bokføringsdag') && headers.includes('Transaksjonstype')
    preview.value = valid ? lines.map(line => Object.fromEntries(parseCSVLine(line).map((value, i) => [headers[i], value]))) : []
    error.value = valid ? '' : t('editor.import.wrongFormat')
  }
  reader.readAsText(file)
}

async function submit() {
  if (result.value) return emit('close')
  importing.value = true
  error.value = ''
  try {
    const response = await $fetch<{ data: { imported: number, matched: number, skipped: number, errors: string[] } }>(`/api/portfolios/${props.portfolioId}/transactions/import`, {
      method: 'POST',
      body: { csvData: csvData.value }
    })
    result.value = response.data
    emit('saved')
  } catch {
    error.value = t('messages.saveError')
  } finally {
    importing.value = false
  }
}
</script>
