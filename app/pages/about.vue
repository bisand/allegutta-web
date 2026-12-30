<template>
  <div class="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
    <h1 class="text-4xl font-semibold tracking-tight text-gray-900 dark:text-white">{{ $t('about.title') }}</h1>

    <div class="mt-8 grid gap-12 lg:grid-cols-[1fr_20rem]">
      <div class="article">
        <template v-for="section in ['club', 'investing', 'deciding'] as const" :key="section">
          <h2>{{ $t(`about.${section}`) }}</h2>
          <p>{{ $t(`about.${section}Text`) }}</p>
        </template>
        <p><NuxtLink :to="localePath('/vedtekter')">{{ $t('homepage.readArticles') }}</NuxtLink></p>

        <h2>{{ $t('about.site') }}</h2>
        <p>{{ $t('about.siteText') }}</p>
        <p>{{ $t('about.siteHistory') }}</p>
      </div>

      <div class="space-y-8">
        <section v-for="list in facts" :key="list.title" class="panel p-5">
          <h2 class="font-semibold text-gray-900 dark:text-white">{{ list.title }}</h2>
          <dl class="mt-3 space-y-3">
            <div v-for="[term, detail] in list.items" :key="term">
              <dt class="text-sm text-gray-600 dark:text-gray-400">{{ term }}</dt>
              <dd class="text-gray-900 dark:text-white">{{ detail }}</dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
const localePath = useLocalePath()
const { t } = useI18n()

const facts = computed(() => [
  {
    title: t('about.facts'),
    items: (['founded', 'startingCapital', 'saving', 'shares', 'votes'] as const).map(key => [t(`about.${key}`), t(`about.${key}Value`)] as const)
  },
  {
    title: t('about.builtWith'),
    items: [
      [t('about.framework'), 'Nuxt 4'],
      [t('about.database'), 'SQLite'],
      [t('about.databaseAccess'), 'Drizzle'],
      [t('about.login'), 'Kinde']
    ] as const
  }
])

useHead({
  title: () => t('about.title'),
  meta: [{ name: 'description', content: () => t('about.clubText') }]
})
</script>
