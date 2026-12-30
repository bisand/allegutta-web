<template>
  <div class="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-16">
    <h1 class="text-3xl font-semibold tracking-tight text-gray-900 dark:text-white">{{ $t('devices.connectTitle') }}</h1>

    <div v-if="request && !expired" class="mt-8 flex flex-col gap-10 sm:flex-row sm:items-center">
      <img :src="request.qr" :alt="$t('devices.qrAlt')" class="size-64 shrink-0 rounded-lg bg-white p-2">
      <div>
        <p class="text-lg text-gray-700 dark:text-gray-300">{{ $t('devices.scan', { address: request.address }) }}</p>
        <p class="mt-3 text-4xl font-semibold tracking-widest text-gray-900 sm:text-5xl dark:text-white">{{ formatCode(request.code) }}</p>
        <p class="mt-6 max-w-prose text-gray-700 dark:text-gray-300">{{ $t('devices.waiting') }}</p>
      </div>
    </div>

    <div v-else-if="expired || failed" class="mt-6" role="alert">
      <p class="text-gray-700 dark:text-gray-300">{{ $t(failed ? 'devices.failed' : 'devices.expired') }}</p>
      <button type="button" class="btn btn-primary mt-4" @click="start">{{ $t('devices.newCode') }}</button>
    </div>
    <p v-else class="mt-6 text-gray-700 dark:text-gray-300">{{ $t('common.loading') }}</p>
  </div>
</template>

<script setup lang="ts">
import { renderSVG } from 'uqr'

const { t } = useI18n()
const localePath = useLocalePath()

const request = ref<{ code: string, address: string, qr: string }>()
const expired = ref(false)
const failed = ref(false)

const formatCode = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`

const { pause, resume } = useIntervalFn(async () => {
  const status = await $fetch('/api/devices/status').catch(() => 'waiting') // no connection right now: keep trying
  if (status === 'approved') {
    pause()
    window.location.replace(localePath('/'))
  } else if (status === 'expired') {
    pause()
    expired.value = true
  }
}, 3000, { immediate: false })

async function start() {
  expired.value = failed.value = false
  request.value = undefined
  try {
    const { code } = await $fetch('/api/devices', { method: 'POST' })
    const path = localePath('/devices')
    request.value = {
      code,
      address: window.location.host + path,
      qr: `data:image/svg+xml,${encodeURIComponent(renderSVG(`${window.location.origin}${path}?code=${code}`))}`
    }
    resume()
  } catch {
    failed.value = true
  }
}
onMounted(start)

useHead({ title: () => t('devices.connectTitle') })
</script>
