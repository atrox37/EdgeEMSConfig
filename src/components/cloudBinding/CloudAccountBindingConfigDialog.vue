<template>
  <FormDialog
    ref="dialog"
    :title="config?.status ? 'Manage device activation' : 'Activate device'"
    width="520px"
    dialog-class="cloud-binding-config"
    modal-class="cloud-binding-modal-overlay"
    :append-to-body="true"
    :destroy-on-close="true"
    :close-on-click-modal="false"
    :close-on-press-escape="!activating"
    :show-close="!activating"
    @close="handleDialogClose"
    @closed="emit('closed')"
  >
    <template #dialog-body>
      <el-form label-width="140px" class="cloud-binding-config__form" @submit.prevent="onSubmit">
        <p v-if="config?.device_sn && !config.status" class="cloud-binding-config__hint">
          Device SN: {{ config.device_sn }}
        </p>
        <el-form-item label="Cloud base URL:" required>
          <el-input v-model="address" :disabled="formDisabled" placeholder="http:// or https://" />
        </el-form-item>
        <el-form-item label="Activation key:" required>
          <el-input
            v-model="keyField"
            :disabled="formDisabled"
            type="password"
            show-password
            autocomplete="off"
            :placeholder="config?.key || 'Enter the activation key'"
          />
        </el-form-item>
        <p v-if="config?.key && !config.status" class="cloud-binding-config__hint">
          Leave the key blank to reuse the saved key.
        </p>
        <p v-if="activationError" class="cloud-binding-config__error" role="alert">
          {{ activationError }}
        </p>
      </el-form>
    </template>

    <template #dialog-footer>
      <div class="cloud-binding-config__footer">
        <el-button :disabled="activating" @click="visible = false">Cancel</el-button>
        <el-button type="primary" :loading="activating" :disabled="formDisabled" @click="onSubmit">
          {{ config?.status ? 'Activate again' : 'Activate' }}
        </el-button>
      </div>
    </template>
  </FormDialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { CloudLinkConfig } from '@/types/cloudBinding'
import FormDialog from '@/components/dialog/FormDialog.vue'

const visible = defineModel<boolean>({ required: true })
const address = defineModel<string>('address', { required: true })
const keyField = defineModel<string>('keyField', { required: true })
const dialog = ref<InstanceType<typeof FormDialog> | null>(null)

const props = defineProps<{
  config: CloudLinkConfig | null
  refreshing: boolean
  activating: boolean
  activationError?: string
}>()

const emit = defineEmits<{
  closed: []
  activate: []
}>()

const formDisabled = computed(() => !props.config || props.refreshing || props.activating)

watch(visible, (isVisible) => {
  if (dialog.value) dialog.value.dialogVisible = isVisible
})

watch(
  dialog,
  (instance) => {
    if (instance) instance.dialogVisible = visible.value
  },
  { flush: 'post' },
)

function handleDialogClose() {
  visible.value = false
}

function onSubmit() {
  if (!formDisabled.value) emit('activate')
}
</script>

<style scoped lang="scss">
.cloud-binding-config__error {
  margin: 0 0 $spacing-sm;
  font-size: $font-size-small;
  color: $danger-color;
}

.cloud-binding-config__hint {
  margin: 0 0 $spacing-sm;
  font-size: $font-size-small;
  color: $text-color-secondary;
}

.cloud-binding-config__footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: $spacing-sm;
  width: 100%;
}
</style>

<style lang="scss">
/* The project overlay is absolute by default. Keep activation dialogs viewport-relative. */
.el-overlay.el-overlay.cloud-binding-modal-overlay {
  position: fixed !important;
  inset: 0 !important;
}

.el-overlay.cloud-binding-modal-overlay .el-overlay-dialog {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 100%;
}

.el-overlay.cloud-binding-modal-overlay .cloud-binding-config.el-dialog {
  max-width: calc(100vw - 32px);
}

.el-overlay.cloud-binding-modal-overlay .cloud-binding-config .el-dialog__body {
  overflow: visible;
}

.el-overlay.cloud-binding-modal-overlay .cloud-binding-config .el-dialog__footer {
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: $spacing-sm;
  padding-top: $spacing-md;
}
</style>
