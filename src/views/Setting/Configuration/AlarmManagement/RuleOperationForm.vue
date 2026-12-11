<template>
  <FormDialog
    ref="dialog"
    :title="editingRule ? 'Edit Rule' : 'New Rule'"
    width="min(820px, calc(100vw - 32px))"
    dialog-class="management-editor"
    :close-on-press-escape="!submitting"
    :before-close="beforeClose"
    @close="resetPointRequest"
  >
    <template #dialog-body>
      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-width="120px"
        label-position="right"
        class="alarm-rule-form"
        :disabled="submitting"
      >
        <el-form-item label="Rule Name:" prop="rule_name" class="alarm-rule-form__full-row">
          <el-input v-model="form.rule_name" />
        </el-form-item>
        <template v-if="canEditBinding">
          <div class="alarm-rule-form__monitor-group">
            <el-form-item
              label="Monitor Data:"
              prop="channel_id"
              class="alarm-rule-form__monitor-instance"
            >
              <el-select
                v-model="form.channel_id"
                filterable
                placeholder="Select instance"
                @change="changeInstance"
              >
                <el-option
                  v-for="item in instanceOptions"
                  :key="item.id"
                  :label="item.label"
                  :value="item.id"
                />
              </el-select>
            </el-form-item>
            <el-form-item
              prop="data_type"
              label-width="0"
              class="alarm-rule-form__monitor-point-type"
            >
              <el-select
                v-model="form.data_type"
                placeholder="Select point type"
                :disabled="!isTopologyInstance"
                @change="form.point_id = null"
              >
                <el-option
                  v-for="item in alarmPointTypes"
                  :key="item.value"
                  :label="item.label"
                  :value="item.value"
                />
              </el-select>
            </el-form-item>
            <el-form-item prop="point_id" label-width="0" class="alarm-rule-form__monitor-point">
              <el-select
                v-model="form.point_id"
                filterable
                :disabled="!isTopologyInstance || !form.data_type || loadingPoints"
                :loading="loadingPoints"
                placeholder="Select point"
              >
                <el-option
                  v-for="item in pointOptions"
                  :key="item.id"
                  :label="item.label"
                  :value="item.id"
                />
              </el-select>
            </el-form-item>
          </div>
        </template>
        <el-form-item
          v-else-if="editingRule"
          label="Monitor Data:"
          class="alarm-rule-form__full-row"
        >
          <span>
            {{
              [
                editingRule.service_type,
                editingRule.device_name || editingRule.channel_id,
                editingRule.data_type,
                editingRule.point_name || editingRule.point_id,
              ]
                .filter((value) => value != null)
                .join(' / ')
            }}
          </span>
        </el-form-item>
        <div class="alarm-rule-form__condition-row">
          <div class="alarm-rule-form__alarm-level">
            <el-form-item label="Alarm Level:" prop="warning_level">
              <el-select v-model="form.warning_level">
                <el-option
                  v-for="item in alarmLevels"
                  :key="item.value"
                  :label="item.label"
                  :value="item.value"
                />
              </el-select>
            </el-form-item>
          </div>
          <div class="alarm-rule-form__condition-group">
            <el-form-item label="Condition:" prop="operator" class="alarm-rule-form__operator">
              <el-select v-model="form.operator">
                <el-option v-if="legacyOperator" :label="legacyOperator" :value="legacyOperator" />
                <el-option
                  v-for="operator in operators"
                  :key="operator"
                  :label="operator"
                  :value="operator"
                />
              </el-select>
            </el-form-item>
            <el-form-item prop="value" label-width="0" class="alarm-rule-form__value">
              <el-input-number v-model="form.value" :controls="false" placeholder="Value" />
            </el-form-item>
          </div>
        </div>
        <el-form-item label="Enabled:" class="alarm-rule-form__full-row">
          <el-switch v-model="form.enabled" />
        </el-form-item>
        <el-form-item label="Description:" class="alarm-rule-form__full-row">
          <el-input
            v-model="form.description"
            type="textarea"
            :rows="3"
            maxlength="50"
            show-word-limit
          />
        </el-form-item>
      </el-form>
    </template>
    <template #dialog-footer>
      <el-button :disabled="submitting" @click="close">Cancel</el-button>
      <el-button type="primary" :loading="submitting" :disabled="loadingPoints" @click="save">
        Save
      </el-button>
    </template>
  </FormDialog>
</template>

<script setup lang="ts">
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { computed, nextTick, reactive, ref } from 'vue'
import { createRule, getRuleDetail, updateRule } from '@/api/alarm'
import { getInstancePoints } from '@/api/devicesManagement'
import { useProductCatalogStore } from '@/stores/productCatalog'
import { getChannelBindings } from '@/api/stationTopology'
import FormDialog from '@/components/dialog/FormDialog.vue'
import { usePermission } from '@/composables/usePermission'
import type { InstancePointList } from '@/types/deviceConfiguration'
import type { RuleFormModel, RuleInfo } from '@/types/ruleManagement'
import { alarmLevels, alarmPointTypes } from './options'

const operators = ['>', '>=', '<', '<=', '==', '!='] as const
const defaultForm = (): RuleFormModel => ({
  service_type: 'inst',
  rule_name: '',
  channel_id: undefined,
  data_type: null,
  point_id: null,
  warning_level: null,
  operator: null,
  value: null,
  description: '',
  enabled: true,
})

const rules: FormRules<RuleFormModel> = {
  rule_name: [
    {
      required: true,
      whitespace: true,
      message: 'Enter a rule name.',
      trigger: 'blur',
    },
  ],
  channel_id: [{ required: true, message: 'Select an instance.', trigger: 'change' }],
  data_type: [{ required: true, message: 'Select a point type.', trigger: 'change' }],
  point_id: [{ required: true, message: 'Select a point.', trigger: 'change' }],
  warning_level: [{ required: true, message: 'Select an alarm level.', trigger: 'change' }],
  operator: [{ required: true, message: 'Select an operator.', trigger: 'change' }],
  value: [
    {
      type: 'number',
      required: true,
      message: 'Enter a threshold.',
      trigger: 'blur',
    },
  ],
}

const emit = defineEmits<{ saved: [] }>()
const { canWrite } = usePermission()
const dialog = ref<InstanceType<typeof FormDialog>>()
const formRef = ref<FormInstance>()
const form = reactive(defaultForm())
const editingRule = ref<RuleInfo>()
const opening = ref(false)
const submitting = ref(false)
const loadingPoints = ref(false)
let pointRequest = 0

interface SelectOption {
  id: number
  label: string
}

const catalog = useProductCatalogStore()
const instances = ref<SelectOption[]>([])
const points = ref<InstancePointList>()

const canEditBinding = computed(() => {
  const rule = editingRule.value
  return (
    !rule ||
    (rule.service_type === 'inst' && alarmPointTypes.some(({ value }) => value === rule.data_type))
  )
})

const isTopologyInstance = computed(() => instances.value.some(({ id }) => id === form.channel_id))
const legacyOperator = computed(() => {
  const value = editingRule.value?.operator
  return value && !operators.some((operator) => operator === value) ? value : undefined
})

const instanceOptions = computed(() => {
  const rule = editingRule.value
  const id = rule?.channel_id
  if (id == null || instances.value.some((item) => item.id === id)) return instances.value
  return [...instances.value, { id, label: rule?.device_name || `Instance ${id}` }]
})

const pointOptions = computed(() => {
  const options: SelectOption[] =
    form.data_type === 'M'
      ? Object.values(points.value?.measurements ?? {}).map((point) => ({
          id: point.measurement_id,
          label: point.name || `Point ${point.measurement_id}`,
        }))
      : Object.values(points.value?.actions ?? {}).map((point) => ({
          id: point.action_id,
          label: point.name || `Point ${point.action_id}`,
        }))
  const rule = editingRule.value
  if (
    rule?.point_id != null &&
    rule.channel_id === form.channel_id &&
    rule.data_type === form.data_type &&
    !options.some(({ id }) => id === rule.point_id)
  ) {
    options.push({
      id: rule.point_id,
      label: rule.point_name || `Point ${rule.point_id}`,
    })
  }
  return options
})

function resetPointRequest() {
  pointRequest++
  points.value = undefined
  loadingPoints.value = false
}

async function loadPoints(id: number) {
  const request = ++pointRequest
  loadingPoints.value = true
  try {
    const res = await getInstancePoints(id)
    if (request !== pointRequest) return
    if (res.success) points.value = res.data
    else ElMessage.error(res.message || 'Failed to load instance points.')
  } catch {
    // Request reports API errors.
  } finally {
    if (request === pointRequest) loadingPoints.value = false
  }
}

function changeInstance() {
  resetPointRequest()
  const rule = editingRule.value
  form.data_type = rule && rule.channel_id === form.channel_id ? rule.data_type : null
  form.point_id = rule && rule.channel_id === form.channel_id ? rule.point_id : null
  if (isTopologyInstance.value && form.channel_id != null) void loadPoints(form.channel_id)
}

async function loadInstances() {
  try {
    const [res] = await Promise.all([getChannelBindings(), catalog.load()])
    if (!res.success) {
      ElMessage.error(res.message || 'Failed to load instances.')
      return
    }
    const options = new Map<number, SelectOption>()
    for (const binding of res.data.bindings) {
      for (const instance of binding.instances) {
        const id = Number(instance.instanceId)
        if (!Number.isFinite(id) || id <= 0 || options.has(id)) continue
        const name = instance.instanceName || `Instance ${id}`
        const label = binding.productName
          ? `${name} (${catalog.displayName(binding.productName)})`
          : name
        options.set(id, { id, label })
      }
    }
    instances.value = [...options.values()].sort((left, right) => left.id - right.id)
  } catch {
    // Request reports API errors.
  }
}

async function open(id?: number) {
  if (!canWrite.value || opening.value || dialog.value?.dialogVisible) return
  opening.value = true
  try {
    resetPointRequest()
    instances.value = []
    editingRule.value = undefined
    Object.assign(form, defaultForm())
    if (id !== undefined) {
      const res = await getRuleDetail(id)
      const rule = res.data?.list?.[0]
      if (!res.success || !rule) {
        ElMessage.error(res.message || 'Failed to load rule details.')
        return
      }
      editingRule.value = rule
      Object.assign(form, {
        rule_name: rule.rule_name,
        service_type: rule.service_type,
        channel_id: rule.channel_id,
        data_type: rule.data_type,
        point_id: rule.point_id,
        warning_level: rule.warning_level,
        operator: rule.operator,
        value: rule.value,
        enabled: rule.enabled,
        description: rule.description ?? '',
      })
    }

    if (canEditBinding.value) {
      await loadInstances()
      if (isTopologyInstance.value && form.channel_id != null) await loadPoints(form.channel_id)
    }
    if (dialog.value) dialog.value.dialogVisible = true
    await nextTick()
    formRef.value?.clearValidate()
  } catch {
    // Request reports API errors.
  } finally {
    opening.value = false
  }
}

function close() {
  if (dialog.value) dialog.value.dialogVisible = false
}

function beforeClose(done: () => void) {
  if (!submitting.value) done()
}

async function save() {
  if (!canWrite.value || submitting.value || loadingPoints.value || !formRef.value) return
  submitting.value = true
  try {
    if (!(await formRef.value.validate().catch(() => false))) return
    const payload = { ...form, rule_name: form.rule_name.trim() }
    const rule = editingRule.value
    const patch: Partial<RuleFormModel> = {}
    if (rule) {
      if (form.rule_name !== rule.rule_name) patch.rule_name = payload.rule_name
      if (payload.warning_level !== rule.warning_level) patch.warning_level = payload.warning_level
      if (payload.operator !== rule.operator) patch.operator = payload.operator
      if (payload.value !== rule.value) patch.value = payload.value
      if (payload.enabled !== rule.enabled) patch.enabled = payload.enabled
      if (payload.description !== (rule.description ?? '')) patch.description = payload.description
    }

    const bindingChanged =
      canEditBinding.value &&
      rule &&
      (rule.channel_id !== payload.channel_id ||
        rule.data_type !== payload.data_type ||
        rule.point_id !== payload.point_id)
    if (bindingChanged) {
      patch.channel_id = payload.channel_id
      patch.data_type = payload.data_type
      patch.point_id = payload.point_id
    }

    if (rule && !Object.keys(patch).length) {
      close()
      return
    }

    const res = rule ? await updateRule(rule.id, patch) : await createRule(payload)

    if (!res.success) {
      ElMessage.error(res.message || 'Failed to save rule.')
      return
    }
    ElMessage.success(rule ? 'Rule updated successfully.' : 'Rule created successfully.')
    close()
    emit('saved')
  } catch {
    // Request reports API errors and the form stays open for retry.
  } finally {
    submitting.value = false
  }
}

defineExpose({ open })
</script>

<style lang="scss" scoped>
.alarm-rule-form {
  display: flex;
  flex-direction: column;

  &__full-row {
    width: 100%;
  }

  &__monitor-group {
    display: flex;
    align-items: flex-start;
    width: 100%;
    max-width: 100%;
    gap: 8px;
    min-width: 0;
    box-sizing: border-box;
  }

  &__monitor-instance {
    flex: 0 0 340px;
  }

  &__monitor-point-type {
    flex: 0 0 150px;
  }

  &__monitor-point {
    flex: 1 1 180px;
    min-width: 180px;
  }

  &__condition-row {
    display: flex;
    align-items: flex-start;
    width: 100%;
    max-width: 100%;
    gap: 16px;
    min-width: 0;
    box-sizing: border-box;
  }

  &__alarm-level {
    flex: 0 0 340px;
  }

  &__condition-group {
    display: flex;
    flex: 1 1 0%;
    gap: 8px;
    min-width: 0;
  }

  &__operator {
    flex: 0 0 230px;
  }

  &__value {
    flex: 1 1 110px;
    min-width: 110px;
  }

  :deep(.el-form-item) {
    box-sizing: border-box;
    max-width: 100%;
    min-width: 0;
    margin-right: 0;
    margin-bottom: 18px;
  }

  :deep(.el-form-item__content) {
    width: 100%;
    flex: 1 1 0%;
    min-width: 0 !important;
    box-sizing: border-box;
  }

  :deep(.el-input),
  :deep(.el-select),
  :deep(.el-input-number) {
    width: 100% !important;
    min-width: 0;
  }

  :deep(.el-textarea) {
    width: 100%;
  }

  :deep(.el-form-item .el-form-item__error) {
    position: static;
    margin-top: 4px;
    line-height: 18px;
  }
}

@media (max-width: 860px) {
  .alarm-rule-form {
    &__monitor-group,
    &__condition-row {
      flex-direction: column;
    }

    &__monitor-instance,
    &__monitor-point-type,
    &__monitor-point,
    &__alarm-level,
    &__condition-group,
    &__operator,
    &__value {
      flex: 0 1 auto;
      width: 100%;
    }

    &__condition-group {
      flex-direction: column;
    }

    &__monitor-group :deep(.el-form-item:not(:first-child) .el-form-item__content),
    &__condition-group :deep(.el-form-item:not(:first-child) .el-form-item__content) {
      padding-left: 120px;
    }
  }
}
</style>
