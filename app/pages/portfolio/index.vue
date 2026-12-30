<template>
  <div class="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
    <h1 class="text-2xl font-semibold text-gray-900 dark:text-white">{{ $t('header.portfolios') }}</h1>
    <p v-if="!portfolios?.length" class="panel mt-6 p-6 text-gray-700 dark:text-gray-300">{{ $t('portfolio.noPortfolios') }}</p>
    <ul v-else class="panel mt-6 divide-y divide-gray-200 dark:divide-gray-700">
      <li v-for="portfolio in portfolios" :key="portfolio.id">
        <NuxtLink :to="localePath(`/portfolio/${portfolio.id}`)" class="flex items-center justify-between gap-4 p-4 hover:bg-gray-50 sm:px-6 dark:hover:bg-gray-700/40">
          <span class="min-w-0">
            <span class="block font-medium text-gray-900 dark:text-white">{{ portfolio.name }}</span>
            <span class="block truncate text-gray-600 dark:text-gray-400">{{ portfolio.description }}</span>
          </span>
          <ChevronRightIcon class="size-5 shrink-0 text-gray-500" aria-hidden="true" />
        </NuxtLink>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { ChevronRightIcon } from '@heroicons/vue/24/outline'
import type { Portfolio } from '~/stores/portfolio'

const localePath = useLocalePath()
const { t } = useI18n()

const { data: portfolios } = await useFetch('/api/public/portfolios', { key: 'public-portfolios', transform: (reply: { data: Portfolio[] }) => reply.data })

// Nothing to choose between: go straight to the only portfolio, or to the default one
const target = portfolios.value?.length === 1 ? portfolios.value[0] : portfolios.value?.find(p => p.isDefault)
if (target) await navigateTo(localePath(`/portfolio/${target.id}`), { replace: true })

useHead({ title: () => t('header.portfolios') })
</script>
