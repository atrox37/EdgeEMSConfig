<template>
  <el-form class="voltage-class period-delta-form" :model="localCard" label-width="90px">
    <div class="period-delta-form__fields">
      <RuleCardBasicSection v-model:card-data="localCard" />

      <template v-for="{ side, title } in bindings" :key="side">
        <section class="period-delta-form__section">
          <h3 class="period-delta-form__heading">{{ title }}</h3>
          <div class="period-delta-form__point-fields">
            <el-form-item label="Device" label-position="top">
              <el-select
                :model-value="config[side].instance"
                placeholder="Select device"
                filterable
                @update:model-value="selectInstance(side, $event)"
              >
                <el-option
                  v-for="device in deviceOptions[side]"
                  :key="device.id"
                  :label="device.name"
                  :value="device.id"
                />
              </el-select>
            </el-form-item>
            <el-form-item label="Point type" label-position="top">
              <el-select
                :model-value="config[side].pointType"
                placeholder="Select type"
                :disabled="!config[side].instance"
                @update:model-value="selectPointType(side, $event)"
              >
                <el-option label="Measurement" value="measurement" />
                <el-option label="Property" value="property" />
              </el-select>
            </el-form-item>
            <el-form-item
              :label="side === 'input' ? 'Source point' : 'Target point'"
              label-position="top"
            >
              <el-select
                :model-value="config[side].point"
                :placeholder="side === 'input' ? 'Search name or ID' : 'Search name or enter ID'"
                :disabled="!config[side].instance || !config[side].pointType"
                :loading="loadingPoints[side]"
                :allow-create="side === 'output' && canEnterPointId(side)"
                :filter-method="(query: string) => (pointQueries[side] = query)"
                filterable
                @update:model-value="selectPoint(side, $event)"
              >
                <el-option
                  v-for="point in filterPointOptions(side)"
                  :key="point.id"
                  :label="point.name || String(point.id)"
                  :value="point.id"
                />
              </el-select>
            </el-form-item>
          </div>
        </section>

        <section v-if="side === 'input'" class="period-delta-form__section">
          <h3 id="period-delta-period-label" class="period-delta-form__heading">Accumulation period</h3>
          <el-radio-group v-model="config.period" aria-labelledby="period-delta-period-label">
            <el-radio-button v-for="period in periods" :key="period.value" :value="period.value">
              {{ period.label }}
            </el-radio-button>
          </el-radio-group>
          <p v-if="config.period === 'yearly'" class="period-delta-form__hint">
            Each year starts on January 1 in gateway local time. The first valid reading sets the
            baseline and outputs 0.
          </p>
        </section>
      </template>
    </div>
  </el-form>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { getAllInstances, getInstancePoints } from '@/api/devicesManagement'
import type { DeviceInstanceListItem, InstancePointList } from '@/types/deviceConfiguration'
import type { RuleCard } from '@/types/ruleConfiguration'
import RuleCardBasicSection from './sections/RuleCardBasicSection.vue'

type Side = 'input' | 'output'
type PointType = '' | 'measurement' | 'property'

interface Binding {
  name: string
  instance?: number
  instance_id?: number
  instance_name: string
  pointType: PointType
  point?: number
  point_id?: number
  point_name: string
  unit: string
}

interface PeriodDeltaConfig {
  input: Binding
  output: Binding
  period: string
  wires: { default: string[] }
}

interface PointOption {
  id: number
  name: string
  unit: string
}

const bindings = [
  { side: 'input', title: 'Read cumulative value' },
  { side: 'output', title: 'Write the result' },
] as const
const periods = [
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'yearly', label: 'Yearly' },
] as const

const props = defineProps<{ cardData: RuleCard }>()
const emit = defineEmits<{ 'update:cardData': [card: RuleCard] }>()
/** 本地可编辑副本：不直接修改 props.cardData，改动经 emit 上报 */
const localCard = ref<RuleCard>(props.cardData)
const config = computed(() => localCard.value.config as PeriodDeltaConfig)
const devices = ref<DeviceInstanceListItem[]>([])
const points = reactive<Partial<Record<Side, InstancePointList>>>({})
const loadingPoints = reactive({ input: false, output: false })
const pointQueries = reactive({ input: '', output: '' })
const pointRequests = new Map<number, Promise<InstancePointList | undefined>>()

function normalizeBinding(binding: Partial<Binding> | undefined, name: string): Binding {
  return {
    instance_name: '',
    pointType: '',
    point_name: '',
    unit: '',
    ...binding,
    name: binding?.name || name,
    instance: positiveId(binding?.instance ?? binding?.instance_id),
    point: positiveId(binding?.point_id ?? binding?.point),
  }
}

watch(
  () => props.cardData,
  (card) => {
    if (!card) return
    localCard.value = {
      ...card,
      config: {
        ...card.config,
        input: normalizeBinding(card.config?.input, 'X1'),
        output: { ...normalizeBinding(card.config?.output, 'Y1'), name: 'Y1' },
        period: card.config?.period || 'daily',
        wires: card.config?.wires || { default: [] },
      } as PeriodDeltaConfig,
    }
    emit('update:cardData', localCard.value)
  },
  { immediate: true },
)

getAllInstances()
  .then(({ data }) => {
    devices.value = (data?.list ?? [])
      .map((device) => ({ ...device, id: Number(device.id) }))
      .filter((device) => Number.isInteger(device.id) && device.id > 0 && device.name)
  })
  .catch(() => {
    devices.value = []
  })

for (const { side } of bindings) {
  watch(
    () => config.value[side].instance,
    async (instance, _, onCleanup) => {
      let current = true
      onCleanup(() => {
        current = false
      })
      points[side] = undefined
      loadingPoints[side] = Boolean(instance)
      if (!instance) return

      let request = pointRequests.get(instance)
      if (!request) {
        request = getInstancePoints(instance)
          .then(({ data }) => data)
          .catch(() => undefined)
        pointRequests.set(instance, request)
      }
      const data = await request
      if (!data && pointRequests.get(instance) === request) pointRequests.delete(instance)
      if (!current) return

      points[side] = data
      loadingPoints[side] = false
    },
    { immediate: true },
  )
}

const deviceOptions = computed(() => ({
  input: getDeviceOptions(config.value.input),
  output: getDeviceOptions(config.value.output),
}))
const pointOptions = computed(() => ({
  input: getPointOptions(config.value.input, points.input),
  output: getPointOptions(config.value.output, points.output),
}))

function positiveId(value: unknown): number | undefined {
  if (typeof value !== 'number' && (typeof value !== 'string' || !/^\d+$/.test(value.trim()))) {
    return undefined
  }
  const id = Number(value)
  return Number.isSafeInteger(id) && id > 0 && id <= 0xffffffff ? id : undefined
}

function getDeviceOptions(binding: Binding) {
  const id = binding.instance
  if (!id || devices.value.some((device) => device.id === id)) return devices.value
  return [{ id, name: binding.instance_name || `Device ${id}` }, ...devices.value]
}

function getPointOptions(binding: Binding, data?: InstancePointList): PointOption[] {
  const options = binding.pointType === 'measurement'
    ? Object.values(data?.measurements ?? {}).map(({ measurement_id, name, unit }) => ({
        id: measurement_id, name, unit,
      }))
    : Object.values(data?.properties ?? {}).map(({ property_id, name, unit }) => ({
        id: property_id, name, unit,
      }))

  const point = binding.point
  if (point && !options.some(({ id }) => id === point)) {
    options.unshift({ id: point, name: binding.point_name, unit: binding.unit })
  }
  return options
}

function filterPointOptions(side: Side) {
  const options = pointOptions.value[side]
  const query = pointQueries[side].trim().toLowerCase()
  if (!query) return options

  const prefix = config.value[side].pointType === 'measurement' ? 'm' : 'p'
  return options.filter(({ name, id }) =>
    (name ?? '').toLowerCase().includes(query) || `${prefix}${id}`.includes(query),
  )
}

function parsePointId(type: PointType, value: number | string) {
  const prefix = type === 'measurement' ? /^M/i : /^P/i
  return positiveId(typeof value === 'string' ? value.trim().replace(prefix, '') : value)
}

function canEnterPointId(side: Side) {
  const id = parsePointId(config.value[side].pointType, pointQueries[side])
  return id !== undefined && !pointOptions.value[side].some((point) => point.id === id)
}

function clearPoint(binding: Binding) {
  binding.point = undefined
  delete binding.point_id
  binding.point_name = ''
  binding.unit = ''
}

function selectInstance(side: Side, id: number) {
  const binding = config.value[side]
  binding.instance = id
  if ('instance_id' in binding) binding.instance_id = id
  binding.instance_name = devices.value.find((device) => device.id === id)?.name ?? ''
  clearPoint(binding)
}

function selectPointType(side: Side, type: PointType) {
  const binding = config.value[side]
  binding.pointType = type
  clearPoint(binding)
}

function selectPoint(side: Side, value: number | string) {
  const binding = config.value[side]
  const id = parsePointId(binding.pointType, value)
  if (!id) {
    ElMessage.warning('Enter a valid point ID.')
    return
  }

  const point = pointOptions.value[side].find((option) => option.id === id)
  binding.point = id
  if ('point_id' in binding) binding.point_id = id
  binding.point_name = point?.name ?? String(id)
  binding.unit = point?.unit ?? ''
}

function updateBindingDetails(side: Side) {
  const binding = config.value[side]
  const device = devices.value.find(({ id }) => id === binding.instance)
  if (device) binding.instance_name = device.name
  const point = pointOptions.value[side].find(({ id }) => id === binding.point)
  if (point) {
    binding.point_name = point.name
    binding.unit = point.unit || ''
  }
}

function validateForm() {
  updateBindingDetails('input')
  updateBindingDetails('output')
  return Promise.resolve({ valid: true, data: localCard.value })
}

defineExpose({ validateForm })
</script>

<style lang="scss" scoped>
.period-delta-form {
  width: 100%;
  min-height: 0;

  &__fields {
    min-height: 0;
    overflow-y: auto;
    scrollbar-gutter: stable;
  }

  &__section {
    padding-top: 16px;
  }

  &__heading,
  :deep(.basic-section .section__header) {
    margin: 0 0 10px;
    padding-bottom: 8px;
    border-bottom: 1px solid var(--vt-border-color-soft);
    color: var(--vt-text-primary);
    font-size: var(--vt-font-size-base);
    font-weight: var(--vt-font-weight-bold);
  }

  &__point-fields {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.5fr);
    gap: 12px;

    :deep(.el-form-item.el-form-item--label-top) {
      flex-direction: column;
      align-items: stretch;

      .el-form-item__label {
        height: auto;
        margin: 0 0 6px;
        line-height: var(--vt-line-height-normal);
      }
    }
  }

  :deep(.basic-section) {
    .section__title {
      font: inherit;
      color: inherit;
    }

    .section__body--basic {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
      gap: 12px 24px;
    }

    .basic-item {
      min-width: 0;
    }
  }

  &__hint {
    margin: 8px 0 0;
    color: var(--vt-text-secondary);
    font-size: var(--vt-font-size-sm);
  }

  :deep(.el-form-item .el-form-item__content) {
    min-width: 0;
  }

  :deep(.el-select) {
    width: 100%;
  }

  @media (max-width: 680px) {
    :deep(.basic-section .section__body--basic) {
      grid-template-columns: minmax(0, 1fr);
    }

    &__point-fields {
      grid-template-columns: repeat(2, minmax(0, 1fr));

      > :last-child {
        grid-column: 1 / -1;
      }
    }
  }
}
</style>
