<template>
  <div
    class="cloud-binding"
    :class="{
      'cloud-binding--compact': compact,
      'cloud-binding--sidebar': layout === 'sidebar',
      'cloud-binding--dialog-only': dialogOnly,
    }"
  >
    <el-card
      v-if="!dialogOnly"
      class="cloud-binding__card"
      shadow="never"
      footer-class="cloud-link-card-actions"
    >
      <template v-if="layout === 'sidebar'" #header>Device activation</template>

      <div v-if="layout !== 'sidebar'" class="cloud-binding__header">
        <h3 class="cloud-binding__title">Device activation</h3>
        <el-button type="primary" size="small" @click="openConfigure">
          {{ configureLabel }}
        </el-button>
      </div>
      <dl class="cloud-binding__fields">
        <div class="cloud-binding__status-row">
          <dt>Status</dt>
          <dd role="status">
            <el-tag
              :type="binding.config ? (binding.config.status ? 'success' : 'warning') : 'info'"
              size="small"
              class="cloud-binding__status-tag"
            >
              {{ bindingLabel }}
            </el-tag>
          </dd>
        </div>
        <template v-if="binding.config">
          <div>
            <dt>Device SN</dt>
            <dd>{{ binding.config.device_sn || '—' }}</dd>
          </div>
          <div>
            <dt>Cloud base URL</dt>
            <dd :title="binding.config.url || undefined">
              <span class="cloud-binding__clamped-value">
                {{ binding.config.url || 'Not configured' }}
              </span>
            </dd>
          </div>
          <div>
            <dt>Activation key</dt>
            <dd :title="binding.config.key || undefined">
              <span class="cloud-binding__clamped-value">
                {{ binding.config.key || 'Not configured' }}
              </span>
            </dd>
          </div>
        </template>
      </dl>
      <p v-if="binding.loadError" class="cloud-binding__notice" role="alert">
        {{ binding.loadError }}
      </p>
      <p v-else-if="binding.config?.status === false" class="cloud-binding__notice">
        Activate this device before syncing to the cloud.
      </p>

      <template v-if="layout === 'sidebar'" #footer>
        <div class="cloud-binding__footer-actions">
          <el-button
            type="primary"
            size="small"
            class="cloud-binding__configure-btn"
            @click="openConfigure"
          >
            {{ configureLabel }}
          </el-button>
          <slot name="footer-actions" />
        </div>
      </template>
    </el-card>

    <CloudAccountBindingConfigDialog
      v-model="configDialogVisible"
      v-model:address="address"
      v-model:key-field="keyField"
      :config="binding.config"
      :refreshing="binding.refreshing"
      :activating="binding.activating"
      :activation-error="activationError"
      @activate="submitActivation"
      @closed="resetDraft"
    />
  </div>
</template>

<script setup lang="ts">
import { ElMessage } from 'element-plus'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import CloudAccountBindingConfigDialog from './CloudAccountBindingConfigDialog.vue'
import { useCloudAccountBinding } from './useCloudAccountBinding'

const props = withDefaults(
  defineProps<{
    compact?: boolean
    layout?: 'default' | 'sidebar'
    dialogOnly?: boolean
  }>(),
  { compact: false, layout: 'default', dialogOnly: false },
)

const binding = useCloudAccountBinding()
const configDialogVisible = ref(false)
const address = ref('')
const keyField = ref('')
const activationError = ref<string>()
let mounted = true

const configureLabel = computed(() =>
  binding.config?.status ? 'Manage activation' : 'Activate device',
)
const bindingLabel = computed(() => {
  if (binding.refreshing && !binding.config) return 'Checking…'
  if (!binding.config) return 'Status unavailable'
  return binding.config.status ? 'Activated' : 'Not activated'
})

function resetDraft() {
  address.value = binding.config?.url ?? ''
  keyField.value = ''
  activationError.value = undefined
}

async function loadConfig() {
  if ((await binding.refresh()) && configDialogVisible.value) resetDraft()
}

function openConfigure() {
  resetDraft()
  configDialogVisible.value = true
  if (!binding.config || binding.loadError) void loadConfig()
}

async function submitActivation() {
  activationError.value = undefined
  const result = await binding.activate(address.value, keyField.value)
  if (!mounted || !configDialogVisible.value) return
  if (!result.success) {
    activationError.value = result.message
    return
  }

  keyField.value = ''
  configDialogVisible.value = false
  ElMessage.success('Device activated.')
}

onMounted(() => {
  if (!props.dialogOnly) void loadConfig()
})
onBeforeUnmount(() => {
  mounted = false
  keyField.value = ''
})

defineExpose({ openConfigure })
</script>

<style scoped lang="scss">
.cloud-binding {
  margin-bottom: $spacing-md;
}

.cloud-binding--sidebar {
  margin-bottom: 0;
}

.cloud-binding--dialog-only {
  display: contents;
}

.cloud-binding:not(.cloud-binding--sidebar) .cloud-binding__card {
  border: 1px solid $border-color-gray-light;
  border-radius: $border-radius-base;

  :deep(.el-card__body) {
    padding: $spacing-md;
  }
}

.cloud-binding__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: $spacing-md;
  margin-bottom: $spacing-sm;
}

.cloud-binding__title {
  margin: 0;
  font-size: $font-size-base;
  font-weight: $font-weight-semibold;
  color: $text-color-primary;
}

.cloud-binding__fields {
  display: grid;
  gap: $spacing-sm;
  margin: 0;
  font-size: $font-size-small;
  line-height: 1.4;

  > div {
    display: grid;
    grid-template-columns: minmax(0, 38%) minmax(0, 1fr);
    align-items: baseline;
    gap: $spacing-sm;
  }

  > .cloud-binding__status-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
  }

  dt {
    color: var(--vt-text-secondary, $text-color-secondary);
    overflow-wrap: anywhere;
  }

  dd {
    min-width: 0;
    max-width: 100%;
    margin: 0;
    color: var(--vt-text-primary, $text-color-primary);
    overflow-wrap: anywhere;
  }
}

.cloud-binding__status-row .cloud-binding__status-tag {
  max-width: 100%;
  min-height: 24px;
  height: auto;
  white-space: normal;

  :deep(.el-tag__content) {
    min-width: 0;
    overflow-wrap: anywhere;
  }
}

.cloud-binding__notice {
  margin: $spacing-sm 0 0;
  font-size: $font-size-small;
  font-weight: var(--vt-font-weight-medium);
  color: color-mix(in srgb, var(--vt-color-danger) 75%, var(--vt-text-primary));
  line-height: 1.4;
  overflow-wrap: anywhere;
}

.cloud-binding__footer-actions {
  display: flex;
  flex-direction: column;
  gap: $spacing-sm;
  width: 100%;
}

.cloud-binding__footer-actions :deep(.el-button) {
  width: 100%;
  margin-left: 0;
}

.cloud-binding__clamped-value {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
}

.cloud-binding--compact .cloud-binding__title {
  font-size: $font-size-small;
}
</style>
