<template>
  <div class="mx-auto max-w-xl px-4 py-6 sm:px-6 sm:py-8">
    <h1 class="text-2xl font-semibold text-gray-900 dark:text-white">{{ $t('devices.title') }}</h1>

    <ClientOnly>
      <div v-if="!loggedIn" class="mt-4">
        <p class="text-gray-700 dark:text-gray-300">{{ $t('devices.loginFirst') }}</p>
        <a :href="loginUrl" class="btn btn-primary mt-4">{{ $t('common.login') }}</a>
      </div>
      <p v-else-if="user?.isDevice" class="mt-4 text-gray-700 dark:text-gray-300">{{ $t('devices.notHere') }}</p>

      <template v-else>
        <form v-if="found" class="panel mt-6 space-y-5 p-4 sm:p-6" @submit.prevent="approve">
          <div>
            <h2 class="text-lg font-semibold text-gray-900 dark:text-white">{{ $t('devices.approveTitle', { name: found.name }) }}</h2>
            <p class="mt-3 text-3xl font-semibold tracking-widest text-gray-900 dark:text-white">{{ found.code.slice(0, 4) }}-{{ found.code.slice(4) }}</p>
            <p class="mt-3 text-gray-700 dark:text-gray-300">{{ $t('devices.checkCode') }}</p>
          </div>
          <fieldset class="space-y-1 text-gray-900 dark:text-white">
            <legend class="field-label">{{ $t('devices.duration') }}</legend>
            <label class="flex min-h-11 items-center gap-3"><input v-model="remember" type="radio" :value="false" class="size-5 shrink-0"> {{ $t('devices.short') }}</label>
            <label class="flex min-h-11 items-center gap-3"><input v-model="remember" type="radio" :value="true" class="size-5 shrink-0"> {{ $t('devices.long') }}</label>
          </fieldset>
          <label v-if="canManagePortfolios" class="flex min-h-11 items-center gap-3 text-gray-900 dark:text-white"><input v-model="canEdit" type="checkbox" class="size-5 shrink-0"> {{ $t('devices.allowEdit') }}</label>
          <div class="flex gap-3">
            <button type="submit" class="btn btn-primary" :disabled="busy">{{ $t('common.login') }}</button>
            <button type="button" class="btn btn-secondary" @click="reset">{{ $t('common.cancel') }}</button>
          </div>
        </form>

        <form v-else class="panel mt-6 p-4 sm:p-6" @submit.prevent="lookUp">
          <label class="field-label" for="device-code">{{ $t('devices.enterCode') }}</label>
          <div class="flex gap-3">
            <input id="device-code" v-model.trim="code" class="field uppercase" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" required>
            <button type="submit" class="btn btn-primary shrink-0" :disabled="busy">{{ $t('devices.next') }}</button>
          </div>
          <p class="mt-2 text-sm text-gray-600 dark:text-gray-400">{{ $t('devices.howTo', { address }) }}</p>
        </form>

        <p v-if="message" class="mt-4" :class="message.error ? 'form-error' : 'text-gray-900 dark:text-white'" :role="message.error ? 'alert' : 'status'">{{ $t(message.text) }}</p>

        <section v-if="devices.length" class="mt-10" aria-labelledby="devices-heading">
          <h2 id="devices-heading" class="text-lg font-semibold text-gray-900 dark:text-white">{{ $t('devices.loggedIn') }}</h2>
          <ul class="panel mt-3 divide-y divide-gray-200 dark:divide-gray-700">
            <li v-for="device in devices" :key="device.id" class="flex items-center justify-between gap-4 p-4">
              <span>
                <span class="block font-medium text-gray-900 dark:text-white">{{ device.name }}</span>
                <span class="block text-sm text-gray-600 dark:text-gray-400">{{ $t(device.canEdit ? 'devices.canEdit' : 'devices.viewOnly') }}. {{ $t('devices.until', { date: formatDateTime(device.expiresAt) }) }}</span>
              </span>
              <button type="button" class="btn btn-danger shrink-0" @click="remove(device.id)">{{ $t('header.signOut') }}</button>
            </li>
          </ul>
        </section>
      </template>
    </ClientOnly>
  </div>
</template>

<script setup lang="ts">
const { t } = useI18n()
const route = useRoute()
const localePath = useLocalePath()
const config = useRuntimeConfig()
const { loggedIn, user, canManagePortfolios } = useAuthorization()
const { formatDateTime } = useDateTime()

const code = ref(String(route.query.code ?? ''))
const found = ref<{ code: string, name: string }>()
const remember = ref(false)
const canEdit = ref(false)
const busy = ref(false)
const message = ref<{ text: string, error?: boolean }>()
const devices = ref<{ id: string, name: string, canEdit: boolean, expiresAt: string }[]>([])

const address = import.meta.client ? window.location.host + localePath('/connect') : ''
const loginUrl = computed(() => `/api/auth/login?${new URLSearchParams({ org_code: config.public.kindeOrgCode ?? '', postLoginRedirectURL: route.fullPath })}`)

/** Runs a request and shows a message if it fails. */
async function run(request: () => Promise<void>) {
  busy.value = true
  message.value = undefined
  try {
    await request()
  } catch (error) {
    message.value = { text: (error as { statusCode?: number }).statusCode === 404 ? 'devices.unknownCode' : 'devices.failed', error: true }
  } finally {
    busy.value = false
  }
}

const load = async () => { devices.value = await $fetch('/api/devices') }
const lookUp = () => run(async () => { found.value = await $fetch('/api/devices/waiting', { query: { code: code.value } }) })

function reset() {
  found.value = undefined
  code.value = ''
  remember.value = canEdit.value = false
}

const approve = () => run(async () => {
  try {
    await $fetch('/api/devices/approve', { method: 'POST', body: { code: found.value!.code, remember: remember.value, canEdit: canEdit.value } })
  } finally {
    reset()
  }
  message.value = { text: 'devices.approved' }
  await load()
})

const remove = (id: string) => run(async () => {
  await $fetch(`/api/devices/${id}`, { method: 'DELETE' })
  await load()
})

onMounted(async () => {
  if (!loggedIn.value || user.value?.isDevice) return
  await run(load)
  if (code.value) await lookUp()
})

useHead({ title: () => t('devices.title') })
</script>
