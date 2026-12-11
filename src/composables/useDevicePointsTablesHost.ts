import {
  provide,
  readonly,
  ref,
  type Ref,
} from 'vue'
import { ElMessage } from 'element-plus'
import { getAllChannels } from '@/api/channelsManagement'
import {
  executeAction,
  getInstancePoints,
  updateInstanceRouting,
  type InstanceRoutingItem,
  type RoutingFieldErrors,
} from '@/api/devicesManagement'
import { usePointsTablesPage } from '@/composables/usePointsTablesPage'
import type { DeviceEnumDataEdit } from '@/composables/deviceRouting/useDeviceRoutingEditor'
import type {
  InstanceActionItem,
  InstanceMeasurementItem,
  InstancePointList,
} from '@/types/deviceConfiguration'
import { InstanceIdKey, InstanceNameKey } from '@/utils/key'
import wsManager from '@/utils/websocket'

export type DeviceTabName = 'measurement' | 'action'

export const DEVICE_TAB_NAMES: DeviceTabName[] = ['measurement', 'action']

/** 批量发布命令：枚举动作带 enum_key，数值动作带 value。 */
export type DevicePublishCommand =
  | { id: string | number; value: number }
  | { id: string | number; enum_key: string }

export interface DevicePointsData {
  measurement: InstanceMeasurementItem[]
  action: InstanceActionItem[]
}

const emptyOriginalPointsData = (): DevicePointsData => ({
  measurement: [],
  action: [],
})

const deepCloneRows = <T,>(rows: T[]): T[] => JSON.parse(JSON.stringify(rows))

interface DeviceRoutingTableHandle {
  hasChanges?: () => boolean
  hasInvalid?: () => boolean
  getEditedData?: () => unknown[]
  getEnumDataEdits?: () => DeviceEnumDataEdit[]
  applyServerErrors?: (errors: RoutingFieldErrors) => boolean
  clearImportedFileName?: () => void
}

export interface UseDevicePointsTablesHostOptions {
  deviceTabsRef: Ref<{
    resetPublishForTab: (tab: DeviceTabName) => void
    hasPublishChangesForTab: (tab: DeviceTabName) => boolean
    getPointsTable: (tab: DeviceTabName) => {
      getPublishCommands?: () => DevicePublishCommand[]
      resetPublish?: () => void
    } | null | undefined
    getMeasurementRouting: () => DeviceRoutingTableHandle | null | undefined
    getActionRouting: () => DeviceRoutingTableHandle | null | undefined
    applyRealtimeValues?: (
      tab: DeviceTabName,
      values: Record<string, unknown>,
      ts?: Record<string, unknown>,
    ) => void
  } | undefined>
  restorePointsOnCancelEdit?: boolean
  submitLoading?: Ref<boolean>
  publishLoading?: Ref<boolean>
}

function toRoutingItem(item: any, pointType: 'M' | 'A'): InstanceRoutingItem {
  return {
    channel_id: Number(item.routing.channel_id),
    channel_point_id: Number(item.routing.channel_point_id),
    four_remote: String(item.routing.channel_type || '').toUpperCase(),
    point_id: Number(item.point_id),
    point_type: pointType,
    enabled: !!item.routing.enabled,
  }
}

export function useDevicePointsTablesHost(options: UseDevicePointsTablesHostOptions) {
  const {
    deviceTabsRef,
    restorePointsOnCancelEdit = false,
    submitLoading = ref(false),
    publishLoading,
  } = options

  const isEditing = ref(false)
  const activeTab = ref<DeviceTabName>('measurement')
  const instanceName = ref('')
  const instanceId = ref(0)
  const measurementRows = ref<InstanceMeasurementItem[]>([])
  const actionRows = ref<InstanceActionItem[]>([])
  const channelsForRouting = ref<Array<{ id: number; name: string }>>([])
  const originalPointsData = ref<DevicePointsData>(emptyOriginalPointsData())
  const pageId = ref('')
  /**
   * 本页点表数据自己的加载态。
   * 不用 globalStore.loading：那是「全站任意请求在途」的并集，
   * 后台轮询/告警刷新都会点亮它，导致无关的转圈和表格重挂载。
   */
  const pointsLoading = ref(false)

  const resetPublishForTab = (tab: DeviceTabName) => deviceTabsRef.value?.resetPublishForTab(tab)
  const resetPublishAll = () => {
    DEVICE_TAB_NAMES.forEach((tab) => resetPublishForTab(tab))
  }

  const pageUi = usePointsTablesPage({
    secondaryViewCommand: 'routing',
    secondaryViewMode: 'routing',
    activeTab,
    resetPublishForTab: (tab) => resetPublishForTab(tab as DeviceTabName),
    resetPublishAll,
    resolvePublishDirtyForTab: (tab) =>
      !!deviceTabsRef.value?.hasPublishChangesForTab(tab as DeviceTabName),
  })

  provide(InstanceNameKey, readonly(instanceName))
  provide(InstanceIdKey, readonly(instanceId))

  const getHasChanges = (): boolean =>
    !!(
      deviceTabsRef.value?.getMeasurementRouting()?.hasChanges?.() ||
      deviceTabsRef.value?.getActionRouting()?.hasChanges?.()
    )

  const applyPointsList = (data: InstancePointList) => {
    measurementRows.value = data.measurements ? Object.values(data.measurements) : []
    actionRows.value = data.actions ? Object.values(data.actions) : []
    originalPointsData.value = {
      measurement: deepCloneRows(measurementRows.value),
      action: deepCloneRows(actionRows.value),
    }
  }

  const refreshPointsBaseline = async () => {
    pointsLoading.value = true
    try {
      const res = await getInstancePoints(instanceId.value)
      if (res.success) {
        applyPointsList(res.data as InstancePointList)
        return true
      }
    } catch {
      console.error('Failed to refresh points data')
    } finally {
      pointsLoading.value = false
    }
    return false
  }

  const loadChannelsForRouting = async () => {
    try {
      const res = await getAllChannels()
      const list = Array.isArray(res?.data?.list)
        ? res.data.list
        : Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res)
            ? (res as unknown[])
            : []
      channelsForRouting.value = (list as Array<{ id?: unknown; name?: unknown }>)
        .map((item) => ({
          id: Number(item.id),
          name: String(item.name || ''),
        }))
        .filter((item) => Number.isFinite(item.id) && item.id > 0 && item.name)
    } catch (error) {
      console.error('Failed to load channels:', error)
      channelsForRouting.value = []
    }
  }

  const handleEdit = async () => {
    isEditing.value = true
    pageUi.resetStatusFilters()
    await loadChannelsForRouting()
  }

  const handleSubmit = async () => {
    if (submitLoading.value) return
    if (pageUi.viewMode.value !== 'routing') {
      isEditing.value = false
      return
    }

    const measurementRouting = deviceTabsRef.value?.getMeasurementRouting()
    const actionRouting = deviceTabsRef.value?.getActionRouting()
    const invalidTabs: Array<'measurement' | 'action'> = []
    if (measurementRouting?.hasInvalid?.()) invalidTabs.push('measurement')
    if (actionRouting?.hasInvalid?.()) invalidTabs.push('action')
    if (invalidTabs.length > 0) {
      ElMessage.warning('Routings has invalid data, please correct and submit again')
      pageUi.invalidChecked.value = true
      activeTab.value = invalidTabs[0]
      return
    }

    const measurementMappings = measurementRouting?.getEditedData?.() || []
    const actionMappings = actionRouting?.getEditedData?.() || []
    const routingPayload = [
      ...measurementMappings.map((item) => toRoutingItem(item, 'M')),
      ...actionMappings.map((item) => toRoutingItem(item, 'A')),
    ]
    const enumData = [
      ...(measurementRouting?.getEnumDataEdits?.() ?? []).map((edit) => ({ ...edit, point_type: 'M' as const })),
      ...(actionRouting?.getEnumDataEdits?.() ?? []).map((edit) => ({ ...edit, point_type: 'A' as const })),
    ]
    if (!routingPayload.length && !enumData.length) {
      ElMessage.info('No routing changes to submit')
      return
    }

    submitLoading.value = true
    try {
      measurementRouting?.applyServerErrors?.({})
      actionRouting?.applyServerErrors?.({})
      await updateInstanceRouting(instanceId.value, {
        ...(routingPayload.length ? { routing: routingPayload } : {}),
        ...(enumData.length ? { enumData } : {}),
      })

      const refreshed = await refreshPointsBaseline()
      isEditing.value = false
      pageUi.resetStatusFilters()
      if (refreshed) ElMessage.success('Routings updated successfully')
      else ElMessage.warning('Changes were saved, but points could not be refreshed')
    } catch (error) {
      const failure = error as {
        response?: {
          status: number
          data?: { error?: { message?: string; field_errors?: RoutingFieldErrors }; message?: string }
        }
      } | null
      const { status, data } = failure?.response ?? {}
      if (status === 422) {
        const fields = data?.error?.field_errors ?? {}
        const hasMeasurementErrors = measurementRouting?.applyServerErrors?.(fields)
        const hasActionErrors = actionRouting?.applyServerErrors?.(fields)
        if (hasMeasurementErrors || hasActionErrors) {
          pageUi.resetStatusFilters()
          if (!hasMeasurementErrors) activeTab.value = 'action'
          else if (!hasActionErrors || activeTab.value !== 'action') activeTab.value = 'measurement'
        }
      }
      ElMessage.error(data?.error?.message || data?.message || 'Failed to update routings')
    } finally {
      submitLoading.value = false
    }
  }

  const handleSubmitPublish = async () => {
    const sourceRef = deviceTabsRef.value?.getPointsTable(activeTab.value)
    const commands = sourceRef?.getPublishCommands?.() ?? []
    if (!Array.isArray(commands) || commands.length === 0) return

    if (publishLoading) publishLoading.value = true
    try {
      for (const command of commands) {
        const point_id = String(command.id)
        await executeAction(
          instanceId.value,
          'enum_key' in command
            ? { point_id, enum_key: command.enum_key }
            : { point_id, value: command.value },
        )
      }
      pageUi.publishDirty.value = false
      pageUi.isPublish.value = false
      sourceRef?.resetPublish?.()
    } finally {
      if (publishLoading) publishLoading.value = false
    }
  }

  const performDiscardEdit = () => {
    if (restorePointsOnCancelEdit) {
      measurementRows.value = deepCloneRows(originalPointsData.value.measurement)
      actionRows.value = deepCloneRows(originalPointsData.value.action)
    }
    isEditing.value = false
    pageUi.resetStatusFilters()
    deviceTabsRef.value?.getMeasurementRouting()?.clearImportedFileName?.()
    deviceTabsRef.value?.getActionRouting()?.clearImportedFileName?.()
    pageUi.resetPublishState()
  }

  const handleCancelEdit = () => {
    pageUi.handleCancelEdit(getHasChanges, performDiscardEdit)
  }

  const teardownWebSocket = () => {
    if (!pageId.value) return
    try {
      wsManager.unsubscribe(pageId.value)
    } catch {
      // ignore unsubscribe errors on teardown
    }
    pageId.value = ''
  }

  const subscribeWebSocket = (localInstanceId: number) => {
    teardownWebSocket()
    pageId.value = `inst-${localInstanceId}-${Date.now()}`
    wsManager.subscribe(
      {
        source: 'inst',
        channels: [localInstanceId] as unknown as number[],
        dataTypes: ['A', 'M'],
        interval: 1000,
      } as Parameters<typeof wsManager.subscribe>[0],
      {
        onBatchDataUpdate: (payload: any) => {
          if (!payload?.updates?.length) return
          payload.updates.forEach((update: any) => {
            if (update.source && update.source !== 'inst') return
            if (Number(update.channel_id) !== localInstanceId) return
            const dataType = String(update.data_type || '').toUpperCase()
            const values = update.values || {}
            const ts = update.ts || {}
            if (dataType === 'M') {
              deviceTabsRef.value?.applyRealtimeValues?.('measurement', values, ts)
            } else if (dataType === 'A') {
              deviceTabsRef.value?.applyRealtimeValues?.('action', values, ts)
            }
          })
        },
      },
      pageId.value,
    )
  }

  const loadInstanceContext = async (params: { id: number; name?: string }) => {
    instanceId.value = params.id
    if (params.name) instanceName.value = params.name
    await refreshPointsBaseline()
  }

  const resetHostState = () => {
    isEditing.value = false
    pageUi.resetPublishState()
    pageUi.resetStatusFilters()
    pageUi.viewModeSwitch.value = false
    activeTab.value = 'measurement'
  }

  return {
    ...pageUi,
    isEditing,
    activeTab,
    instanceName,
    instanceId,
    measurementRows,
    actionRows,
    channelsForRouting,
    originalPointsData,
    pointsLoading,
    pageId,
    getHasChanges,
    handleEdit,
    handleSubmit,
    submitLoading,
    handleSubmitPublish,
    handleCancelEdit,
    performDiscardEdit,
    refreshPointsBaseline,
    loadInstanceContext,
    resetHostState,
    subscribeWebSocket,
    teardownWebSocket,
    applyPointsList,
  }
}
