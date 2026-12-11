<template>
  <PointTableShell variant="device">
    <template #toolbar>
      <PointTableToolbar
        v-if="props.viewMode === 'points'"
        v-model:signal-name-filter="signalNameFilterRaw"
        :signal-name-options="signalNameOptions"
      >
        <template #actions>
          <el-button v-if="!props.publishMode" type="primary" @click="handleExport">Export</el-button>
        </template>
      </PointTableToolbar>
    </template>

    <el-table
      :data="paginatedData"
      :row-key="(row: any) => row.rowKey"
      :row-class-name="getRowClass"
      :height="tableBodyHeight"
      class="point-table__table"
      empty-text="no Data"
      v-loading="props.loading"
    >
        <el-table-column
          v-for="col in pointColumns"
          :key="col.key"
          :label="col.label"
          :min-width="col.minWidth"
          :width="col.width"
          :class-name="col.className"
          :show-overflow-tooltip="col.key === 'point_name' || col.key === 'description'"
        >
          <template #default="{ row }">
            <PointTableCell :field-class="col.valueClassName">
              <template #display>
                <span
                  v-if="col.key === 'point_name' && props.category !== 'property' && isEnumPoint(row)"
                  class="point-table__name-with-enum"
                >
                  <span class="point-table__name-text">{{ col.display(row, columnCtx) }}</span>
                  <PointEnumMappingTooltip :options="row.enumData" />
                </span>
                <template v-else>{{ col.display(row, columnCtx) }}</template>
              </template>
            </PointTableCell>
          </template>
        </el-table-column>

        <el-table-column
          v-if="!props.publishMode"
          label="Operation"
          min-width="169"
          fixed="right"
          :class-name="POINT_TABLE_COL.operation"
        >
          <template #default="{ row }">
            <PointTableOpCell>
              <PointTableOpBtn
                v-if="
                  props.category === 'action' ||
                  props.category === 'measurement' ||
                  props.category === 'property'
                "
                :variant="props.category === 'property' ? 'execute' : 'publish'"
                icon="i-tabler-send"
                :label="props.category === 'property' ? 'Execute' : 'Publish'"
                @click="handleExecute(row)"
              />
            </PointTableOpCell>
          </template>
        </el-table-column>

        <el-table-column
          v-else
          label="Publish Value"
          min-width="182"
          fixed="right"
          :class-name="POINT_TABLE_COL.publishValue"
        >
          <template #default="{ row }">
            <PointTablePublishCell
              :kind="getPublishKind(row)"
              :enum-data="row.enumData"
              v-model="publishValues[getPointId(row)]"
              @change="notifyPublishChange"
            />
          </template>
        </el-table-column>
    </el-table>

    <template #pagination>
      <PointTablePagination
        v-model:current-page="currentPage"
        v-model:page-size="pageSize"
        :total="total"
        @size-change="() => (currentPage = 1)"
      />
    </template>

    <template #append>
      <ExecuteDialog ref="executeDialogRef" />
    </template>
  </PointTableShell>
</template>

<script setup lang="ts">
import { ref, watch, computed, inject } from 'vue'
import { applyRealtimePointSnapshot, getRealtimePointValue } from '@/utils/pointRealtime'
import { ElMessage } from 'element-plus'
import PointTableOpBtn from '@/components/pointTable/PointTableOpBtn.vue'
import PointTableOpCell from '@/components/pointTable/PointTableOpCell.vue'
import PointEnumMappingTooltip from '@/components/pointTable/PointEnumMappingTooltip.vue'
import PointTableCell from '@/components/pointTable/PointTableCell.vue'
import PointTablePublishCell from '@/components/pointTable/PointTablePublishCell.vue'
import PointTableShell from '@/components/pointTable/PointTableShell.vue'
import PointTableToolbar from '@/components/pointTable/PointTableToolbar.vue'
import PointTablePagination from '@/components/pointTable/PointTablePagination.vue'
import type { PointTablePublishCellKind } from '@/components/pointTable/PointTablePublishCell.vue'
import ExecuteDialog from './ExecuteDialog.vue'
import { isEnumPoint } from '@/utils/pointEnum'
import { POINT_TABLE_COL } from '@/constants/pointTable'
import type {
  InstanceActionItem,
  InstanceMeasurementItem,
  InstancePropertyItem,
  PointEnumOption,
} from '@/types/deviceConfiguration'
import type { DevicePublishCommand } from '@/composables/useDevicePointsTablesHost'
import { InstanceNameKey } from '@/utils/key'
import { usePointTableFilters } from '@/composables/usePointTableFilters'
import { usePointTableBodyHeight } from '@/composables/usePointTableBodyHeight'
import { buildCsv } from '@/utils/csvSchema'
import {
  downloadCsv,
  formatUpdateTimeForCsv,
  getTimestampCompact,
} from '@/utils/csvExport'
import { devicePointCsvSchema } from '@/schemas/devicePoints'
import {
  formatDevicePointValue,
  isEnumMeasurement,
  getDevicePointColumns,
  type DevicePointColumnContext,
  type DevicePointRow,
} from '@/schemas/deviceTableColumns'

interface Props {
  category: 'measurement' | 'action' | 'property'
  points: Array<InstanceActionItem | InstanceMeasurementItem | InstancePropertyItem>
  originalPoints?: Array<InstanceActionItem | InstanceMeasurementItem | InstancePropertyItem>
  viewMode: 'points' | 'routing'
  editFilters: string[]
  isEditing: boolean
  publishMode?: boolean
  loading?: boolean
}
const props = withDefaults(defineProps<Props>(), {
  viewMode: 'points',
  editFilters: () => [],
  publishMode: false,
  loading: false,
})
const tableBodyHeight = usePointTableBodyHeight()
const emit = defineEmits<{
  'publish-change': [dirty: boolean]
  'toggle-publish': []
}>()

const editPoints = ref<any[]>([])
const publishValues = ref<Record<number | string, any>>({})
const injectedInstanceName = inject(InstanceNameKey, ref(''))
const executeDialogRef = ref<{
  open: (
    point_id: string,
    category: 'action' | 'measurement' | 'property',
    enumData?: PointEnumOption[],
  ) => void
} | null>(null)

const {
  signalNameFilterRaw,
  signalNameOptions,
  currentPage,
  pageSize,
  paginatedData,
  total,
} = usePointTableFilters<any>({
  listRef: editPoints,
  getSignalName: (p) => String(p?.name || ''),
  getEditFilters: () => props.editFilters,
})

let rowKeySeed = 1
function createRowKey(): string {
  rowKeySeed += 1
  return `${Date.now()}-${rowKeySeed}-${Math.random().toString(36).slice(2, 8)}`
}

watch(
  () => ({ points: props.points }),
  (val) => {
    if (!Array.isArray(val.points)) return
    editPoints.value = val.points.map((item: any) => {
      const clone = { ...item }
      clone.rowKey = (item as any).rowKey || createRowKey()
      clone.rowStatus = clone.rowStatus || 'normal'
      return clone
    })
  },
  { immediate: true, deep: true },
)

function getPointId(item: DevicePointRow): number {
  if (props.category === 'measurement') return Number(item.measurement_id)
  if (props.category === 'action') return Number(item.action_id)
  if (props.category === 'property') return Number(item.property_id)
  return 0
}

const columnCtx = computed<DevicePointColumnContext>(() => ({
  category: props.category,
  getPointId,
}))

const pointColumns = computed(() => getDevicePointColumns(columnCtx.value))

function getRowClass({ row }: { row?: any }) {
  const item = row || {}
  const baseClass = (item as any)?.isImported
    ? 'row-status-added'
    : `row-status-${item.rowStatus || 'normal'}`
  const classes: string[] = [baseClass]
  if (props.isEditing && (item as any).isInvalid) classes.push('row-invalid')
  return classes.join(' ')
}

function getPublishKind(row: DevicePointRow): PointTablePublishCellKind {
  if (props.category !== 'action') return 'empty'
  return isEnumPoint(row) ? 'device-action-enum' : 'device-action'
}

function notifyPublishChange() {
  emit('publish-change', hasPublishChanges())
}
function hasPublishChanges(): boolean {
  const cmds = getPublishCommands()
  return cmds.length > 0
}
function resetPublish() {
  publishValues.value = {}
  notifyPublishChange()
}
function getPublishCommands(): DevicePublishCommand[] {
  if (props.category !== 'action') return []
  const enumPointIds = new Set(
    editPoints.value.filter((point) => isEnumPoint(point)).map((point) => String(getPointId(point))),
  )
  const commands: DevicePublishCommand[] = []
  Object.entries(publishValues.value).forEach(([key, val]) => {
    if (val !== '' && val !== null && val !== undefined) {
      commands.push(enumPointIds.has(key) ? { id: key, enum_key: String(val) } : { id: key, value: Number(val) })
    }
  })
  return commands
}

function applyRealtimeValues(
  values: Record<string, unknown>,
  ts?: Record<string, unknown>,
) {
  if (props.category === 'property') {
    // 属性是静态值，无采集时间要求，也不能把文本或 null 强制转换为数值。
    editPoints.value.forEach((point) => {
      const id = String(getPointId(point))
      if (Object.prototype.hasOwnProperty.call(values, id)) point.value = values[id]
    })
    return
  }
  applyRealtimePointSnapshot(editPoints.value, getPointId, values, ts)
}

function handleExecute(item: any) {
  const id = getPointId(item)
  executeDialogRef.value?.open(
    String(id),
    props.category,
    props.category === 'action' && isEnumPoint(item) ? item.enumData ?? [] : undefined,
  )
}

const handleExport = async () => {
  const allPoints = editPoints.value
  if (!allPoints || allPoints.length === 0) {
    ElMessage.warning('No data to export')
    return
  }
  const rows = allPoints.map((item: any) => ({
    point_id: getPointId(item),
    point_name: String(item.name || ''),
    value: props.category === 'property'
      ? (item.value ?? '')
      : isEnumMeasurement(item, props.category)
        ? formatDevicePointValue(item, props.category)
        : (getRealtimePointValue(item.value, item.update_ts) ?? ''),
    update_time:
      props.category === 'property' ? '' : formatUpdateTimeForCsv(item.update_ts),
    unit: String(item.unit || ''),
    description: String(item.description || ''),
  }))
  const csvContent = buildCsv(devicePointCsvSchema, rows)
  const safeName =
    String(injectedInstanceName?.value || '')
      .trim()
      .replace(/[^\w-]+/g, '_') || 'device'
  const filename = `${safeName}_${props.category}_points_${getTimestampCompact()}.csv`
  const saveResult = await downloadCsv(csvContent, filename)
  ElMessage.success(`Exported to ${saveResult.displayPath}`)
}

defineExpose({
  getPublishCommands,
  resetPublish,
  hasPublishChanges,
  applyRealtimeValues,
})
</script>
