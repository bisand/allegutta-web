<!-- Form dialog: slides up from the bottom on phones, centred on larger screens. The action bar stays in view. -->
<template>
  <TransitionRoot :show="open" as="template">
    <Dialog class="relative z-70" @close="close">
      <TransitionChild as="template" enter="duration-200 ease-out" enter-from="opacity-0" enter-to="opacity-100" leave="duration-150 ease-in" leave-from="opacity-100"
        leave-to="opacity-0">
        <div class="fixed inset-0 bg-black/50 transition-opacity" aria-hidden="true" />
      </TransitionChild>

      <div class="fixed inset-0 flex items-end justify-center sm:items-center sm:p-6">
        <TransitionChild as="template" enter="duration-200 ease-out" enter-from="translate-y-full sm:translate-y-4 sm:opacity-0" enter-to="translate-y-0 sm:opacity-100"
          leave="duration-150 ease-in" leave-from="translate-y-0 sm:opacity-100" leave-to="translate-y-full sm:translate-y-4 sm:opacity-0">
          <DialogPanel class="flex max-h-[92dvh] w-full flex-col rounded-t-2xl bg-white transition motion-reduce:transition-none sm:max-w-lg sm:rounded-lg dark:bg-gray-800">
            <div class="flex items-center justify-between gap-4 border-b border-gray-200 py-2 pr-2 pl-4 sm:pl-6 dark:border-gray-700">
              <DialogTitle class="text-lg font-semibold text-gray-900 dark:text-white">{{ title }}</DialogTitle>
              <button type="button" class="btn px-3 text-gray-600 dark:text-gray-300" :aria-label="$t('common.close')" @click="close">
                <XMarkIcon class="size-6" aria-hidden="true" />
              </button>
            </div>
            <form class="flex min-h-0 flex-col" @submit.prevent="emit('submit')">
              <div class="space-y-5 overflow-y-auto px-4 py-5 sm:px-6">
                <slot />
              </div>
              <div class="flex items-center gap-3 border-t border-gray-200 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 dark:border-gray-700">
                <slot name="actions" />
              </div>
            </form>
          </DialogPanel>
        </TransitionChild>
      </div>
    </Dialog>
  </TransitionRoot>
</template>

<script setup lang="ts">
import { Dialog, DialogPanel, DialogTitle, TransitionChild, TransitionRoot } from '@headlessui/vue'
import { XMarkIcon } from '@heroicons/vue/24/outline'

const props = defineProps<{ open: boolean, title: string, dirty?: boolean }>()
const emit = defineEmits<{ close: [], submit: [] }>()
const { t } = useI18n()

// A tap outside the sheet must not throw away what was typed
function close() {
  if (!props.dirty || window.confirm(t('editor.discard'))) emit('close')
}
</script>
