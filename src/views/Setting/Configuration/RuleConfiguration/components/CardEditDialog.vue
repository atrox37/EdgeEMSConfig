<template>
  <FormDialog
    ref="formDialogRef"
    :title="`Edit ${card?.label}`"
    :width="isPeriodDelta ? 'min(94vw, 960px)' : '90%'"
    :dialog-class="isPeriodDelta ? 'rule-card-edit-dialog rule-card-edit-dialog--period-delta' : 'rule-card-edit-dialog'"
    @close="handleClose"
    :style="isPeriodDelta ? undefined : { height: '80%' }"
  >
    <template #dialog-body>
      <div
        v-if="card"
        class="voltage-class card-edit-dialog"
        :class="{ 'card-edit-dialog--period-delta': isPeriodDelta }"
      >
        <!-- 使用动态组件承载具体类型的表单组件 -->
        <component :is="currentFormComponent" ref="childFormRef" :cardData="localCard" />
      </div>
    </template>
    <template #dialog-footer>
      <el-button @click="handleClose">Cancel</el-button>
      <el-button type="primary" @click="handleSave">{{ isPeriodDelta ? 'Apply' : 'Submit' }}</el-button>
    </template>
  </FormDialog>
</template>

<script setup lang="ts">
import { ref, watch, computed } from 'vue'
import FunctionSwitchForm from './customCardForm/FunctionSwitchForm.vue'
import ActionChangeValue from './customCardForm/ActionChangeValue.vue'
import ActionPeriodDelta from './customCardForm/ActionPeriodDelta.vue'
import type { RuleCard } from '@/types/ruleConfiguration'

interface Props {
  visible: boolean
  card: RuleCard | null
}
interface Emits {
  (e: 'update:visible', value: boolean): void
  (e: 'save', card: RuleCard): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const localCard = ref<RuleCard | null>(null)
const formDialogRef = ref<any>(null)
const childFormRef = ref<any>(null)

const componentMap: Record<string, any> = {
  'function-switch': FunctionSwitchForm,
  'action-changeValue': ActionChangeValue,
  'action-periodDelta': ActionPeriodDelta,
}

const isPeriodDelta = computed(() => props.card?.type === 'action-periodDelta')

const currentFormComponent = computed(() => {
  const type = localCard.value?.type || ''
  return componentMap[type] || null
})

// 监听外部card变化，同步到本地
watch(
  () => props.card,
  (newCard) => {
    if (newCard) {
      localCard.value = deepClone(newCard)
    }
  },
  { immediate: true },
)

// 同步外部可见性到 FormDialog 内部的 dialogVisible
watch(
  () => props.visible,
  (visible) => {
    if (formDialogRef.value) {
      formDialogRef.value.dialogVisible = visible
    }
  },
  { immediate: true },
)

const handleClose = () => {
  emit('update:visible', false)
}

const handleSave = async () => {
  if (!localCard.value) return
  const result = await (childFormRef.value?.validateForm?.() ??
    Promise.resolve({ valid: true, data: localCard.value }))
  if (!result?.valid) return
  emit('save', result.data)
}

function deepClone<T>(obj: T): T {
  try {
    // structuredClone 在旧运行时可能缺失，这是特性探测后的回退路径
    // （该行本身类型合法，用 @ts-expect-error 会触发 "Unused directive"）
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore
    if (typeof structuredClone === 'function') return structuredClone(obj)
  } catch {}
  return JSON.parse(JSON.stringify(obj))
}
</script>

<style lang="scss" scoped>
.voltage-class {
  .card-edit-dialog {
    color: var(--vt-text-primary);
    width: 100%;
    height: 100%;
    min-height: 0;

    &--period-delta {
      display: flex;
      height: auto;
    }

    :deep(.el-form) {
      display: flex;
      flex-direction: column;
      height: 100%;
      width: 100%;
      .el-form-item {
        margin-bottom: 0px;

        .el-form-item__label {
          font-weight: 600;
          color: var(--vt-text-primary);
        }
      }
    }
  }
}

:deep(.rule-card-edit-dialog:not(.rule-card-edit-dialog--period-delta).el-dialog) {
  display: flex;
  flex-direction: column;
  width: min(92vw, 1200px) !important;
  min-width: 720px;
  max-height: calc(100vh - 32px);
}

:deep(.rule-card-edit-dialog .el-dialog__body) {
  display: flex;
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
}

:global(.el-dialog.rule-card-edit-dialog--period-delta) {
  max-height: calc(100vh - 32px);
}

:global(.rule-card-edit-dialog--period-delta .el-dialog__body) {
  display: flex;
  min-height: 0;
  overflow: hidden;
}

:deep(.rule-card-edit-dialog .el-dialog__footer) {
  flex: 0 0 auto;
}
</style>
