<template>
  <footer class="print:hidden border-t border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900">
    <div class="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 text-sm text-gray-700 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8 dark:text-gray-300">
      <p>Aksjespareklubben Allegutta</p>
      <nav class="flex flex-wrap gap-x-6 gap-y-2" :aria-label="$t('footer.links')">
        <NuxtLink v-for="link in links" :key="link.to" :to="localePath(link.to)" class="py-1 hover:underline">{{ link.label }}</NuxtLink>
        <a href="mailto:support@allegutta.net" class="py-1 hover:underline">support@allegutta.net</a>
      </nav>
    </div>
  </footer>
</template>

<script setup lang="ts">
const localePath = useLocalePath()
const { t } = useI18n()

const links = computed(() => [
  { to: '/about', label: t('common.about') },
  { to: '/vedtekter', label: t('common.vedtekter') },
  { to: '/privacy', label: t('common.privacyPolicy') }
])
</script>
