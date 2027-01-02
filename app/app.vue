<template>
  <div>
    <NuxtRouteAnnouncer />
    <AppHeader />
    <main class="min-h-screen print:min-h-0 print:bg-white bg-gray-50 dark:bg-gray-900">
      <NuxtPage />
    </main>
    <AppFooter />
    
    <!-- PWA Install Prompt -->
    <PWAInstallPrompt />
    
    <!-- Toast notifications can be added later with a custom implementation -->
  </div>
</template>

<script setup lang="ts">
// Global app setup
const { locale } = useI18n()
useHead({
  htmlAttrs: { lang: locale },
  titleTemplate: title => title && title !== 'AlleGutta' ? `${title} - AlleGutta` : 'AlleGutta'
})

// Initialize Pinia store
const portfolioStore = usePortfolioStore()

onMounted(() => {
  // Initialize portfolio store (will fetch public portfolios and user data if authenticated)
  portfolioStore.initialize()
})
</script>
