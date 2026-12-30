<template>
  <div class="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
    <h1 class="text-4xl font-semibold tracking-tight text-gray-900 dark:text-white">{{ $t('privacy.title') }}</h1>
    <div class="article mt-8">
      <template v-for="section in ['open', 'stored', 'cookies', 'contact'] as const" :key="section">
        <h2>{{ $t(`privacy.${section}`) }}</h2>
        <p>{{ $t(`privacy.${section}Text`) }}</p>
      </template>
      <p><a href="mailto:support@allegutta.net">support@allegutta.net</a></p>
    </div>
  </div>
</template>

<script setup lang="ts">
const { t } = useI18n()

useHead({ title: () => t('privacy.title') })
</script>
