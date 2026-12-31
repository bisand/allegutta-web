<template>
  <div class="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-20">
    <h1 class="max-w-3xl text-4xl font-semibold tracking-tight text-balance text-gray-900 sm:text-6xl dark:text-white">{{ $t('homepage.title') }}</h1>
    <p class="mt-5 max-w-prose text-lg text-gray-700 dark:text-gray-300">{{ $t('homepage.intro') }}</p>
    <NuxtLink :to="localePath('/portfolio')" class="btn btn-primary mt-8 px-6 text-base">{{ $t('homepage.viewPortfolio') }}</NuxtLink>

    <section v-if="portfolio?.companies.length" class="mt-16 border-t border-gray-200 pt-10 dark:border-gray-700" aria-labelledby="companies-heading">
      <h2 id="companies-heading" class="text-xl font-semibold text-gray-900 dark:text-white">{{ $t('homepage.companies') }}</h2>
      <ul class="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-2xl font-medium tracking-tight text-brass-600 sm:gap-x-8 sm:text-3xl dark:text-brass-200">
        <li v-for="company in portfolio.companies" :key="company">{{ company }}</li>
      </ul>
      <p v-if="portfolio.year" class="mt-6 text-gray-700 dark:text-gray-300">
        {{ $t('homepage.yearReturn') }}
        <strong class="font-semibold" :class="changeClass(portfolio.year.percent)"><span v-if="portfolio.year.estimated.length" class="mr-1 font-normal">{{ $t('returns.approximately') }}</span>{{ formatPercentageChange(portfolio.year.percent, { decimals: 0 }).value }}</strong>
      </p>
    </section>

    <section class="mt-16 border-t border-gray-200 pt-10 dark:border-gray-700" aria-labelledby="club-heading">
      <h2 id="club-heading" class="text-xl font-semibold text-gray-900 dark:text-white">{{ $t('homepage.club') }}</h2>
      <dl class="mt-5 grid gap-8 md:grid-cols-3">
        <div v-for="fact in ['saving', 'votes', 'holding']" :key="fact">
          <dt class="font-semibold text-gray-900 dark:text-white">{{ $t(`homepage.${fact}`) }}</dt>
          <dd class="mt-1 text-gray-700 dark:text-gray-300">{{ $t(`homepage.${fact}Text`) }}</dd>
        </div>
      </dl>
      <div class="mt-8 flex flex-wrap gap-3">
        <NuxtLink :to="localePath('/about')" class="btn btn-secondary">{{ $t('homepage.aboutClub') }}</NuxtLink>
        <NuxtLink :to="localePath('/vedtekter')" class="btn btn-secondary">{{ $t('homepage.readArticles') }}</NuxtLink>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import type { Portfolio, PortfolioDetails } from '~/stores/portfolio'

const localePath = useLocalePath()
const { t } = useI18n()
const { formatPercentageChange } = useCurrency()

// The default portfolio comes first
const { data: id } = await useFetch('/api/public/portfolios', { key: 'main-portfolio', transform: (reply: { data: Portfolio[] }) => reply.data[0]?.id ?? null })
const { data: portfolio } = await useFetch(`/api/portfolios/${id.value}/enhanced`, {
  immediate: !!id.value,
  // Only what is shown here, so the amounts don't follow along in the page
  transform: ({ holdings, returns }: PortfolioDetails) => ({
    companies: holdings.map(h => (h.instrumentName || h.symbol).replace(/ (ASA|plc|Limited|AG)$/, '')).sort((a, b) => a.localeCompare(b, 'nb')),
    year: returns.filter(r => r.period === 'year').map(({ percent, estimated }) => ({ percent, estimated }))[0]
  })
})

useHead({ meta: [{ name: 'description', content: () => t('homepage.intro') }] })
</script>
