<template>
  <div class="mx-auto max-w-md px-4 py-24 text-center">
    <h1 class="text-2xl font-semibold text-gray-900 dark:text-white">{{ $t('offline.title') }}</h1>
    <p class="mt-2 text-gray-700 dark:text-gray-300">{{ $t('offline.message') }}</p>
    <button type="button" class="btn btn-primary mt-6" @click="reload">{{ $t('offline.retry') }}</button>
  </div>
</template>

<script setup lang="ts">
const { t } = useI18n()
const localePath = useLocalePath()

const reload = () => window.location.reload()
useEventListener('online', () => navigateTo(localePath('/')))

useHead({ title: () => t('offline.title') })
</script>
