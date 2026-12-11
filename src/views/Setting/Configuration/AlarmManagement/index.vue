<template>
  <ManagementListLayout
    title="Alarm Config"
    :page="pagination.page"
    :page-size="pagination.pageSize"
    :total="pagination.total"
    :loading="busy"
    @refresh="refreshList"
    @page-change="handlePageChange"
    @size-change="handlePageSizeChange"
  >
    <template #filters>
      <el-form :model="criteria" inline @submit.prevent="applyFilters">
        <el-form-item label="Keyword:">
          <el-input
            v-model="criteria.keyword"
            placeholder="Search rules"
            clearable
            @input="scheduleKeywordFilter"
          />
        </el-form-item>
        <el-form-item label="Alarm Level:">
          <el-select
            v-model="criteria.warning_level"
            placeholder="Select alarm level"
            clearable
            fit-input-width
            @change="applyFilters"
          >
            <el-option
              v-for="level in alarmLevels"
              :key="level.value"
              :label="level.label"
              :value="level.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="Enabled:">
          <el-select
            v-model="criteria.enabled"
            placeholder="Select enabled status"
            clearable
            fit-input-width
            @change="applyFilters"
          >
            <el-option label="Enabled" :value="true" />
            <el-option label="Disabled" :value="false" />
          </el-select>
        </el-form-item>
      </el-form>
    </template>
    <template #actions>
      <IconButton
        v-if="canWrite"
        icon="i-tabler-plus"
        text="New"
        :disabled="busy"
        @click="editor?.open()"
      />
    </template>

    <el-table v-loading="loading" :data="tableData" row-key="id" height="100%">
      <el-table-column prop="rule_name" label="Rule Name" min-width="150" show-overflow-tooltip />
      <el-table-column
        label="Alarm Level"
        class-name="management-list__control-cell"
        min-width="140"
      >
        <template #default="{ row }">
          <el-tag :type="levelFor(row.warning_level)?.type" effect="light">
            {{ levelFor(row.warning_level)?.label || '—' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="Monitor Data" min-width="220" show-overflow-tooltip>
        <template #default="{ row }">{{ formatMonitorData(ruleRow(row)) }}</template>
      </el-table-column>
      <el-table-column label="Condition" min-width="110" show-overflow-tooltip>
        <template #default="{ row }">
          {{ row.operator && row.value != null ? `${row.operator} ${row.value}` : '—' }}
        </template>
      </el-table-column>
      <el-table-column label="Description" min-width="155" show-overflow-tooltip>
        <template #default="{ row }">{{ row.description || '—' }}</template>
      </el-table-column>
      <el-table-column label="Created At" min-width="170">
        <template #default="{ row }">{{ formatDateTime(row.created_at) }}</template>
      </el-table-column>
      <el-table-column label="Enabled" class-name="management-list__control-cell" width="115">
        <template #default="{ row }">
          <el-switch
            v-if="canWrite"
            :model-value="row.enabled"
            :loading="toggling.has(row.id)"
            :disabled="busy"
            :aria-label="`Enable or disable ${row.rule_name}`"
            @change="setEnabled(ruleRow(row), $event === true)"
          />
          <el-tag v-else :type="row.enabled ? 'success' : 'danger'" effect="light">
            {{ row.enabled ? 'Enabled' : 'Disabled' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column
        v-if="canWrite"
        label="Operation"
        class-name="management-list__control-cell"
        fixed="right"
        width="155"
      >
        <template #default="{ row }">
          <el-button
            class="management-list__row-action"
            link
            type="primary"
            :disabled="busy"
            @click="editor?.open(row.id)"
          >
            <AppIcon name="i-tabler-edit" className="management-list__row-action-icon" />
            Edit
          </el-button>
          <el-button
            class="management-list__row-action"
            link
            type="danger"
            :disabled="busy"
            @click="removeRule(ruleRow(row))"
          >
            <AppIcon name="i-tabler-trash" className="management-list__row-action-icon" />
            Delete
          </el-button>
        </template>
      </el-table-column>
    </el-table>

    <template #dialog>
      <RuleOperationForm ref="editor" @saved="fetchTableData" />
    </template>
  </ManagementListLayout>
</template>

<script setup lang="ts">
import { ElMessage } from 'element-plus'
import { computed, onScopeDispose, reactive, ref, watch } from 'vue'
import { disableRule, enableRule } from '@/api/alarm'
import AppIcon from '@/components/AppIcon.vue'
import IconButton from '@/components/common/IconButton.vue'
import ManagementListLayout from '@/components/common/ManagementListLayout.vue'
import { usePermission } from '@/composables/usePermission'
import { useTableData } from '@/composables/useTableData'
import type { RuleInfo } from '@/types/ruleManagement'
import { formatDateTime } from '@/utils/date'
import { asTableRow } from '@/utils/tableRow'
import { alarmLevels, alarmPointTypes } from './options'
import RuleOperationForm from './RuleOperationForm.vue'

const { canWrite } = usePermission()
const editor = ref<InstanceType<typeof RuleOperationForm>>()
const toggling = reactive(new Set<number>())
const criteria = reactive<{
  keyword: string
  warning_level?: number
  enabled?: boolean
}>({ keyword: '' })
const {
  tableData,
  pagination,
  loading,
  filters,
  fetchTableData,
  handlePageChange,
  handlePageSizeChange,
  deleteRow,
} = useTableData<RuleInfo>({
  listUrl: '/alarmApi/rules',
  deleteUrl: '/alarmApi/rules/{id}',
  defaultPageSize: 20,
})

const busy = computed(() => loading.value || toggling.size > 0)

const ruleRow = (row: unknown) => asTableRow<RuleInfo>(row)
const levelFor = (level: number | null) => alarmLevels.find(({ value }) => value === level)

function formatMonitorData(row: RuleInfo) {
  const type = alarmPointTypes.find(({ value }) => value === row.data_type)?.label ?? row.data_type
  return (
    [
      row.service_type,
      row.device_name || row.channel_id,
      type,
      row.point_name || row.point_id,
      row.unit,
    ]
      .filter((value) => value != null && value !== '')
      .join(' / ') || '—'
  )
}

let keywordTimeout: ReturnType<typeof setTimeout> | undefined
let pendingFilters = false

function scheduleKeywordFilter() {
  clearTimeout(keywordTimeout)
  keywordTimeout = setTimeout(applyFilters, 400)
}

function applyFilters() {
  clearTimeout(keywordTimeout)
  if (busy.value) {
    pendingFilters = true
    return
  }
  pendingFilters = false
  Object.assign(filters, { ...criteria, keyword: criteria.keyword.trim() })
  void fetchTableData(true)
}

function refreshList() {
  Object.assign(criteria, {
    keyword: '',
    warning_level: undefined,
    enabled: undefined,
  })
  applyFilters()
}

watch(busy, (loading) => {
  if (!loading && pendingFilters) applyFilters()
})
onScopeDispose(() => clearTimeout(keywordTimeout))

async function setEnabled(row: RuleInfo, enabled: boolean) {
  if (!canWrite.value || busy.value) return
  toggling.add(row.id)
  try {
    const res = await (enabled ? enableRule(row.id) : disableRule(row.id))
    if (res.success) {
      const current = tableData.value.find(({ id }) => id === row.id)
      if (current) current.enabled = enabled
      await fetchTableData()
    } else {
      ElMessage.error(res.message || 'Failed to update rule status.')
    }
  } catch {
    // Request reports API errors.
  } finally {
    toggling.delete(row.id)
  }
}

function removeRule(row: RuleInfo) {
  if (canWrite.value && !busy.value) {
    void deleteRow(row.id, `Delete rule "${row.rule_name}"?`)
  }
}
</script>
