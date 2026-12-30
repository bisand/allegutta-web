<template>
  <div class="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
    <div class="flex items-center justify-between gap-4">
      <h1 class="text-2xl font-semibold text-gray-900 dark:text-white">{{ $t('header.portfolios') }}</h1>
      <button type="button" class="btn btn-primary" @click="creating = true">
        <PlusIcon class="size-5" aria-hidden="true" />
        {{ $t('portfolio.createPortfolio') }}
      </button>
    </div>

    <p v-if="!store.portfolios.length" class="panel mt-6 p-6 text-gray-700 dark:text-gray-300">
      {{ $t(ready ? 'editor.noPortfolios' : 'common.loading') }}
    </p>
    <ul v-else class="panel mt-6 divide-y divide-gray-200 dark:divide-gray-700">
      <li v-for="portfolio in store.portfolios" :key="portfolio.id">
        <NuxtLink :to="localePath(`/admin/portfolios/${portfolio.id}`)" class="flex items-center justify-between gap-4 p-4 hover:bg-gray-50 sm:px-6 dark:hover:bg-gray-700/40">
          <span class="min-w-0">
            <span class="block font-medium text-gray-900 dark:text-white">
              {{ portfolio.name }}
              <span v-if="portfolio.isDefault" class="font-normal text-gray-600 dark:text-gray-400">({{ $t('portfolio.default') }})</span>
            </span>
            <span class="block truncate text-gray-600 dark:text-gray-400">{{ portfolio.description }}</span>
          </span>
          <ChevronRightIcon class="size-5 shrink-0 text-gray-500" aria-hidden="true" />
        </NuxtLink>
      </li>
    </ul>

    <UISheet :open="creating" :title="$t('portfolio.createPortfolio')" :dirty="!!(form.name || form.description)" @close="closeSheet" @submit="create">
      <div>
        <label class="field-label" for="new-name">{{ $t('common.name') }}</label>
        <input id="new-name" v-model.trim="form.name" class="field" type="text" required>
      </div>
      <div>
        <label class="field-label" for="new-description">{{ $t('portfolio.portfolioDescription') }}</label>
        <input id="new-description" v-model.trim="form.description" class="field" type="text">
      </div>
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
      <template #actions>
        <button type="submit" class="btn btn-primary ml-auto" :disabled="store.loading">{{ $t('portfolio.createPortfolio') }}</button>
      </template>
    </UISheet>
  </div>
</template>

<script setup lang="ts">
import { ChevronRightIcon, PlusIcon } from '@heroicons/vue/24/outline'

definePageMeta({ middleware: ['admin-client'] })

const store = usePortfolioStore()
const localePath = useLocalePath()
const { t } = useI18n()

const ready = ref(false)
onMounted(() => store.fetchPortfolios().finally(() => { ready.value = true }))

const creating = ref(false)
const form = ref({ name: '', description: '' })
const error = ref('')

function closeSheet() {
  creating.value = false
  form.value = { name: '', description: '' }
  error.value = ''
}

async function create() {
  try {
    const portfolio = await store.createPortfolio(form.value)
    await navigateTo(localePath(`/admin/portfolios/${portfolio.id}`))
  } catch {
    error.value = t('messages.saveError')
  }
}

useHead({ title: () => t('portfolio.management') })
</script>
