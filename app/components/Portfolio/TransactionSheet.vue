<template>
  <UISheet :open="open" :title="$t(transaction ? 'transaction.edit' : 'transaction.new')" :dirty="dirty" @close="emit('close')" @submit="save">
    <fieldset>
      <legend class="field-label">{{ $t('transaction.type') }}</legend>
      <div class="flex flex-wrap gap-2">
        <button v-for="type in COMMON_TRANSACTION_TYPES" :key="type" type="button" class="btn" :class="form.type === type ? 'btn-primary' : 'btn-secondary'"
          :aria-pressed="form.type === type" @click="setType(type)">
          {{ $t(`transaction.types.${type}`) }}
        </button>
        <select class="field w-auto min-w-0 flex-1 basis-32 pr-10 text-sm" :value="isOther ? form.type : ''" :aria-label="$t('transaction.otherTypes')"
          @change="setType(($event.target as HTMLSelectElement).value as TransactionType)">
          <option value="" disabled>{{ $t('transaction.otherTypes') }}</option>
          <option v-for="type in OTHER_TRANSACTION_TYPES" :key="type" :value="type">{{ $t(`transaction.types.${type}`) }}</option>
        </select>
      </div>
    </fieldset>

    <template v-if="amountOnly">
      <div>
        <label class="field-label" for="tx-amount">{{ $t('transaction.amount') }} ({{ currency }})</label>
        <input id="tx-amount" v-model="form.cash" class="field" type="number" inputmode="decimal" step="any" :min="form.type === 'SALDO_ADJUSTMENT' ? undefined : 0.01" required>
        <p v-if="form.type === 'SALDO_ADJUSTMENT'" class="mt-1 text-sm text-gray-600 dark:text-gray-400">{{ $t('transaction.adjustmentHelp') }}</p>
      </div>
    </template>

    <template v-else>
      <div>
        <label class="field-label" for="tx-security">{{ $t('transaction.security') }}</label>
        <select id="tx-security" v-model="form.security" class="field pr-10" required>
          <option value="" disabled>{{ $t('transaction.chooseSecurity') }}</option>
          <option v-if="isOther" value="CASH">{{ $t('transaction.cashOnly') }}</option>
          <optgroup v-if="owned.length" :label="$t('transaction.owned')">
            <option v-for="s in owned" :key="s.symbol" :value="s.symbol">{{ s.name === s.symbol ? s.symbol : `${s.name} (${s.symbol})` }}</option>
          </optgroup>
          <optgroup v-if="form.type !== 'SELL' && sold.length" :label="$t('transaction.previouslyOwned')">
            <option v-for="s in sold" :key="s.symbol" :value="s.symbol">{{ s.symbol }}</option>
          </optgroup>
          <option v-if="form.type !== 'SELL'" :value="NEW">{{ $t('transaction.newSecurity') }}</option>
        </select>
        <p v-if="form.type === 'SELL' && form.security" class="mt-1 text-sm text-gray-600 dark:text-gray-400">
          {{ $t('transaction.available', { quantity: formatNumber(available, Number.isInteger(available) ? 0 : 2) }) }}
        </p>
      </div>

      <div v-if="form.security === NEW" class="grid grid-cols-[1fr_1.6fr] gap-4">
        <div>
          <label class="field-label" for="tx-symbol">{{ $t('transaction.symbol') }}</label>
          <input id="tx-symbol" v-model.trim="form.symbol" class="field uppercase" type="text" autocapitalize="characters" autocomplete="off" maxlength="50" placeholder="DNB" required>
        </div>
        <div>
          <label class="field-label" for="tx-isin">ISIN</label>
          <input id="tx-isin" v-model.trim="form.isin" class="field uppercase" type="text" autocapitalize="characters" autocomplete="off" pattern="[A-Za-z]{2}[A-Za-z0-9]{9}[0-9]"
            :title="$t('transaction.isinHelp')" placeholder="NO0010161896" required>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-4">
        <div>
          <label class="field-label" for="tx-quantity">{{ $t('transaction.quantity') }}</label>
          <input id="tx-quantity" v-model="form.quantity" class="field" type="number" inputmode="decimal" step="any" min="0" required>
        </div>
        <div>
          <label class="field-label" for="tx-price">{{ $t('transaction.pricePerShare') }}</label>
          <input id="tx-price" v-model="form.price" class="field" type="number" inputmode="decimal" step="any" min="0" required>
        </div>
      </div>
    </template>

    <div class="grid grid-cols-2 gap-4">
      <div>
        <label class="field-label" for="tx-date">{{ $t('common.date') }}</label>
        <input id="tx-date" v-model="form.date" class="field" type="date" required>
      </div>
      <div v-if="!amountOnly">
        <label class="field-label" for="tx-fees">{{ $t('transaction.fees') }}</label>
        <input id="tx-fees" v-model="form.fees" class="field" type="number" inputmode="decimal" step="any" min="0">
      </div>
    </div>

    <div v-if="editableEffect">
      <label class="field-label" for="tx-effect">{{ $t('transaction.cashEffect') }} ({{ currency }})</label>
      <input id="tx-effect" v-model="form.effect" class="field" type="number" inputmode="decimal" step="any" required>
      <p class="mt-1 text-sm text-gray-600 dark:text-gray-400">{{ $t('transaction.cashEffectHelp') }}</p>
    </div>

    <div>
      <label class="field-label" for="tx-notes">{{ $t('transaction.notesOptional') }}</label>
      <input id="tx-notes" v-model="form.notes" class="field" type="text" maxlength="1000">
    </div>

    <p v-if="oversold" class="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">{{ $t('transaction.oversold') }}</p>
    <p v-if="error" class="form-error" role="alert">{{ error }}</p>

    <template #actions>
      <button v-if="transaction" type="button" class="btn btn-danger -ml-3 px-3" :disabled="saving" :aria-label="$t('transaction.delete')" @click="remove">
        <TrashIcon class="size-5" aria-hidden="true" />
      </button>
      <p class="mr-auto text-sm tabular-nums text-gray-600 dark:text-gray-400" aria-live="polite">
        {{ $t('transaction.cash') }}
        <span class="block text-base font-semibold" :class="changeClass(effect)">{{ formatCurrencyChange(effect, currency).value }}</span>
      </p>
      <button type="submit" class="btn btn-primary" :disabled="saving">{{ $t(saving ? 'editor.saving' : 'common.save') }}</button>
    </template>
  </UISheet>
</template>

<script setup lang="ts">
import { TrashIcon } from '@heroicons/vue/24/outline'
import type { Transaction } from '~/stores/portfolio'

export interface Security { symbol: string, isin: string | null, name: string, quantity: number }

const props = defineProps<{ open: boolean, portfolioId: string, currency: string, securities: Security[], transaction: Transaction | null }>()
const emit = defineEmits<{ close: [], saved: [] }>()

const { t } = useI18n()
const { formatCurrencyChange, formatNumber } = useCurrency()

const NEW = '+new'

const blank = () => ({
  type: 'BUY' as TransactionType,
  security: '',
  symbol: '',
  isin: '',
  quantity: '' as number | '',
  price: '' as number | '',
  fees: 0 as number | '',
  cash: '' as number | '',
  effect: 0 as number | '',
  date: new Date().toLocaleDateString('sv-SE'), // today as YYYY-MM-DD
  notes: ''
})

const form = ref(blank())
const initial = ref('')
const saving = ref(false)
const error = ref('')

watch(() => props.open, (open) => {
  if (!open) return
  error.value = ''
  const tx = props.transaction
  form.value = tx
    ? {
        type: tx.type,
        security: tx.symbol,
        symbol: '',
        isin: '',
        quantity: Math.abs(tx.quantity),
        price: tx.price,
        fees: tx.fees,
        cash: tx.type === 'SALDO_ADJUSTMENT' ? tx.quantity * tx.price : Math.abs(tx.quantity * tx.price),
        effect: tx.amount ?? cashImpact(tx.type, tx.quantity, tx.price, tx.fees),
        date: tx.date.slice(0, 10),
        notes: tx.notes ?? ''
      }
    : blank()
  initial.value = JSON.stringify(form.value)
}, { immediate: true })

const dirty = computed(() => JSON.stringify(form.value) !== initial.value)

const isOther = computed(() => (OTHER_TRANSACTION_TYPES as readonly string[]).includes(form.value.type))

// The broker books some payouts as a deposit on the share itself; those keep quantity and price
const bookedOnShare = computed(() => !!props.transaction && isCashOnly(props.transaction.type) && props.transaction.symbol !== 'CASH')
const amountOnly = computed(() => form.value.type === 'SALDO_ADJUSTMENT' || (isCashOnly(form.value.type) && !bookedOnShare.value))

// For exchanges, refunds and the like only the broker's statement tells what happened to the cash
const editableEffect = computed(() => isOther.value && !amountOnly.value)

const owned = computed(() => props.securities.filter(s => s.quantity > 0 || (form.value.type === 'SELL' && s.symbol === props.transaction?.symbol)))
const sold = computed(() => props.securities.filter(s => s.quantity <= 0))

const available = computed(() => {
  const held = props.securities.find(s => s.symbol === form.value.security)?.quantity ?? 0
  const tx = props.transaction
  return tx?.type === 'SELL' && tx.symbol === form.value.security ? held + tx.quantity : held
})
const oversold = computed(() => form.value.type === 'SELL' && !!form.value.security && Number(form.value.quantity) > available.value)

const payload = computed(() => {
  const f = form.value
  const isNew = f.security === NEW
  const cash = Number(f.cash)
  return {
    type: f.type,
    symbol: amountOnly.value ? 'CASH' : isNew ? f.symbol.toUpperCase() : f.security,
    isin: amountOnly.value ? null : isNew ? f.isin.toUpperCase() : props.securities.find(s => s.symbol === f.security)?.isin ?? null,
    quantity: amountOnly.value ? (f.type === 'WITHDRAWAL' ? -cash : cash) : Number(f.quantity),
    price: amountOnly.value ? 1 : Number(f.price),
    fees: amountOnly.value && props.transaction?.type !== f.type ? 0 : Number(f.fees)
  }
})

const effect = computed(() => {
  if (editableEffect.value) return Number(form.value.effect)
  const { type, quantity, price, fees } = payload.value
  const calculated = Math.round(cashImpact(type, quantity, price, fees) * 100) / 100 || 0
  // Brokers round differently, so keep their figure when it agrees with ours
  const tx = props.transaction
  const booked = tx?.type === type ? tx.amount : null
  return booked != null && Math.abs(booked - calculated) < 1 && Math.abs(tx!.quantity * tx!.price) === Math.abs(quantity * price) && tx!.fees === fees ? booked : calculated
})

function setType(type: TransactionType) {
  form.value.type = type
  if (type === 'SELL' && !owned.value.some(s => s.symbol === form.value.security)) form.value.security = ''
  if (!isOther.value && form.value.security === 'CASH') form.value.security = ''
}

async function save() {
  saving.value = true
  error.value = ''
  const tx = props.transaction
  const url = `/api/portfolios/${props.portfolioId}/transactions`
  try {
    await $fetch(tx ? `${url}/${encodeURIComponent(tx.id)}` : url, {
      method: tx ? 'PUT' : 'POST',
      body: {
        ...payload.value,
        amount: effect.value,
        date: form.value.date === tx?.date.slice(0, 10) ? tx.date : form.value.date,
        notes: form.value.notes
      }
    })
    emit('saved')
    emit('close')
  } catch {
    error.value = t('messages.saveError')
  } finally {
    saving.value = false
  }
}

async function remove() {
  const tx = props.transaction
  if (!tx || !window.confirm(t('transaction.confirmDelete'))) return
  saving.value = true
  error.value = ''
  try {
    await $fetch<unknown>(`/api/portfolios/${props.portfolioId}/transactions/${encodeURIComponent(tx.id)}`, { method: 'DELETE' })
    emit('saved')
    emit('close')
  } catch {
    error.value = t('messages.deleteError')
  } finally {
    saving.value = false
  }
}
</script>
