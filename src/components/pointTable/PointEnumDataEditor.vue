<script setup lang="ts">
import { Switch } from '@element-plus/icons-vue'
import { computed } from 'vue'
import { isEnumOptionConfigured } from '@/utils/pointEnum'
import type { PointEnumOption } from '@/types/deviceConfiguration'

const props = defineProps<{
  /** 行内草稿，编辑态直接修改 option.value。 */
  options?: PointEnumOption[] | null
  /** 已保存的实例生效值，用于标记修改项。 */
  baseline?: PointEnumOption[] | null
  editable: boolean
  error?: string
  serverErrors?: Record<string, string>
}>()

const emit = defineEmits<{
  change: [key: string]
}>()

const baselineValues = computed(
  () =>
    new Map(
      (props.baseline ?? []).map((option) => [
        String(option.key),
        String(option.value ?? '').trim(),
      ]),
    ),
)

const enumError = computed(() => {
  const optionPaths = new Set(props.options?.map((option) => `enumData.${option.key}`))
  const messages = Object.entries(props.serverErrors ?? {})
    .filter(
      ([field]) =>
        (field === 'enumData' || field.startsWith('enumData.')) && !optionPaths.has(field),
    )
    .map(([, message]) => message)
  return [props.error, ...messages].filter(Boolean).join(' · ')
})

function isModified(option: PointEnumOption): boolean {
  return props.editable && option.value.trim() !== (baselineValues.value.get(option.key) ?? '')
}
</script>

<template>
  <div class="point-table__enum">
    <div class="point-table__enum-title">
      <span class="point-table__enum-title-icon"><Switch aria-hidden="true" /></span>
      Enum Mapping
    </div>

    <div v-if="options?.length" class="point-table__enum-list">
      <div v-for="option in options" :key="option.key" class="point-table__enum-item">
        <div class="point-table__enum-option">
          <span class="point-table__enum-key" :title="option.key">{{ option.key }}</span>
          <span class="point-table__enum-label" :title="option.label">{{ option.label }}</span>
        </div>
        <div class="point-table__enum-value" :class="{ 'field-modified': isModified(option) }">
          <el-input
            v-if="editable"
            v-model="option.value"
            size="small"
            clearable
            placeholder="Value"
            :aria-label="`Device value for ${option.label || option.key}`"
            :class="{
              'point-table__enum-input--invalid': !!(
                error ||
                serverErrors?.enumData ||
                serverErrors?.[`enumData.${option.key}`]
              ),
            }"
            @input="emit('change', option.key)"
            @clear="emit('change', option.key)"
          />
          <div
            v-if="editable && serverErrors?.[`enumData.${option.key}`]"
            class="point-table__enum-error"
          >
            {{ serverErrors[`enumData.${option.key}`] }}
          </div>
          <template v-if="!editable">
            <span
              v-if="isEnumOptionConfigured(option)"
              class="point-table__enum-device-value"
              :title="option.value"
            >
              {{ option.value }}
            </span>
            <span v-else class="point-table__enum-warning">Not configured</span>
          </template>
        </div>
      </div>
    </div>
    <div v-else class="point-table__enum-empty">No enum options defined</div>

    <div v-if="enumError" class="point-table__enum-error">{{ enumError }}</div>
  </div>
</template>
