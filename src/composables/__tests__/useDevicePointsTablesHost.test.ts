import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import wsManager from '@/utils/websocket'
import { useDevicePointsTablesHost } from '@/composables/useDevicePointsTablesHost'
import { destroyComposableMount, mountComposable } from './composableTestUtils'

const {
  confirmMock,
  elMessage,
  getInstancePointsMock,
  updateInstanceRoutingMock,
  updateMeasurementEnumDataMock,
  updateActionEnumDataMock,
  getAllChannelsMock,
} = vi.hoisted(() => ({
  confirmMock: vi.fn(),
  elMessage: {
    info: vi.fn(),
    error: vi.fn(),
    success: vi.fn(),
    warning: vi.fn(),
  },
  getInstancePointsMock: vi.fn(),
  updateInstanceRoutingMock: vi.fn(),
  updateMeasurementEnumDataMock: vi.fn(),
  updateActionEnumDataMock: vi.fn(),
  getAllChannelsMock: vi.fn(),
}))

vi.mock('element-plus', () => ({
  ElMessage: elMessage,
  ElMessageBox: {
    confirm: confirmMock,
  },
}))

vi.mock('@/api/devicesManagement', () => ({
  getInstancePoints: getInstancePointsMock,
  updateInstanceRouting: updateInstanceRoutingMock,
  updateMeasurementEnumData: updateMeasurementEnumDataMock,
  updateActionEnumData: updateActionEnumDataMock,
  executeAction: vi.fn(),
}))

vi.mock('@/api/channelsManagement', () => ({
  getAllChannels: getAllChannelsMock,
}))

vi.mock('@/utils/websocket', () => ({
  default: {
    subscribe: vi.fn(),
    unsubscribe: vi.fn(),
  },
}))

const sampleInstancePoints = {
  measurements: {
    1: { point_id: 1, signal_name: 'M1', routing: { channel_id: 1, channel_point_id: 2, enabled: true } },
  },
  actions: {},
  properties: {
    2: { point_id: 2, signal_name: 'P1' },
  },
}

function createDeviceTabsRef(overrides: {
  measurementRouting?: Record<string, unknown>
  actionRouting?: Record<string, unknown>
  pointsTable?: Record<string, unknown>
} = {}) {
  const resetPublishForTab = vi.fn()
  const hasPublishChangesForTab = vi.fn(() => false)

  return ref({
    resetPublishForTab,
    hasPublishChangesForTab,
    getPointsTable: vi.fn(() => ({
      getPublishCommands: vi.fn(() => []),
      resetPublish: vi.fn(),
      ...(overrides.pointsTable ?? {}),
    })),
    getMeasurementRouting: vi.fn(() => ({
      hasChanges: vi.fn(() => false),
      hasInvalid: vi.fn(() => false),
      getEditedData: vi.fn(() => []),
      clearImportedFileName: vi.fn(),
      ...(overrides.measurementRouting ?? {}),
    })),
    getActionRouting: vi.fn(() => ({
      hasChanges: vi.fn(() => false),
      hasInvalid: vi.fn(() => false),
      getEditedData: vi.fn(() => []),
      clearImportedFileName: vi.fn(),
      ...(overrides.actionRouting ?? {}),
    })),
    applyRealtimeValues: vi.fn(),
  })
}

async function mountHost(options: {
  restorePointsOnCancelEdit?: boolean
  tabOverrides?: Parameters<typeof createDeviceTabsRef>[0]
} = {}) {
  const deviceTabsRef = createDeviceTabsRef(options.tabOverrides)
  const mounted = await mountComposable(() =>
    useDevicePointsTablesHost({
      deviceTabsRef,
      restorePointsOnCancelEdit: options.restorePointsOnCancelEdit ?? false,
    }),
  )
  return { ...mounted, deviceTabsRef }
}

describe('useDevicePointsTablesHost', () => {
  beforeEach(() => {
    confirmMock.mockReset()
    elMessage.info.mockReset()
    elMessage.error.mockReset()
    elMessage.success.mockReset()
    elMessage.warning.mockReset()
    getInstancePointsMock.mockReset()
    updateInstanceRoutingMock.mockReset()
    updateMeasurementEnumDataMock.mockReset()
    updateActionEnumDataMock.mockReset()
    getAllChannelsMock.mockReset()
    getInstancePointsMock.mockResolvedValue({ success: true, data: sampleInstancePoints })
    getAllChannelsMock.mockResolvedValue({ data: { list: [{ id: 1, name: 'Ch-1' }] } })
  })

  it('subscribes to measurement and action and ignores property updates', async () => {
    const { result, wrapper, scope, deviceTabsRef } = await mountHost()
    result.subscribeWebSocket(7)
    const [subscription, listener] = vi.mocked(wsManager.subscribe).mock.calls.at(-1)!
    expect(subscription.dataTypes).toEqual(['A', 'M'])
    const values = { 1: null, 2: 0 }
    const ts = { 1: 0, 2: 1700000000000 }
    listener!.onBatchDataUpdate?.({ updates: [
      { source: 'inst', channel_id: 7, data_type: 'M', values, ts },
      { source: 'inst', channel_id: 7, data_type: 'P', values: { 1: 'manufacturer', 2: 0 } },
      { source: 'inst', channel_id: 7, data_type: 'A', values: { 1: 23 }, ts },
      { source: 'comsrv', channel_id: 7, data_type: 'A', values: { 1: 99 }, ts },
    ] })
    expect(deviceTabsRef.value.applyRealtimeValues.mock.calls).toEqual([
      ['measurement', values, ts],
      ['action', { 1: 23 }, ts],
    ])
    destroyComposableMount(wrapper, scope)
  })

  it('keeps the selected action tab when entering routing view', async () => {
    const { result, wrapper, scope } = await mountHost()
    result.activeTab.value = 'action'

    result.handleDropdownCommand('routing')
    await wrapper.vm.$nextTick()

    expect(result.viewMode.value).toBe('routing')
    expect(result.activeTab.value).toBe('action')

    destroyComposableMount(wrapper, scope)
  })

  it('keeps the selected action tab when entering publish mode', async () => {
    const { result, wrapper, scope } = await mountHost()
    result.activeTab.value = 'action'

    await result.togglePublishMode()

    expect(result.isPublish.value).toBe(true)
    expect(result.activeTab.value).toBe('action')

    destroyComposableMount(wrapper, scope)
  })

  it('restores row data on cancel when restorePointsOnCancelEdit is enabled', async () => {
    const { result, wrapper, scope } = await mountHost({ restorePointsOnCancelEdit: true })

    await result.loadInstanceContext({ id: 7, name: 'Device-A' })
    result.measurementRows.value = [
      {
        point_id: 99,
        signal_name: 'edited',
        routing: { channel_id: 1, channel_point_id: 1, enabled: true },
      },
    ] as unknown as typeof result.measurementRows.value
    result.isEditing.value = true

    result.performDiscardEdit()

    expect(result.isEditing.value).toBe(false)
    expect(result.measurementRows.value).toEqual(
      expect.arrayContaining([expect.objectContaining({ point_id: 1, signal_name: 'M1' })]),
    )

    destroyComposableMount(wrapper, scope)
  })

  it('exits edit mode without submitting when view mode is points', async () => {
    const { result, wrapper, scope } = await mountHost()
    result.isEditing.value = true
    result.viewModeSwitch.value = false

    await result.handleSubmit()

    expect(result.isEditing.value).toBe(false)
    expect(updateInstanceRoutingMock).not.toHaveBeenCalled()

    destroyComposableMount(wrapper, scope)
  })

  it('shows info when submitting routing with no changes', async () => {
    const { result, wrapper, scope } = await mountHost()
    result.viewModeSwitch.value = true

    await result.handleSubmit()

    expect(elMessage.info).toHaveBeenCalledWith('No routing changes to submit')
    expect(updateInstanceRoutingMock).not.toHaveBeenCalled()

    destroyComposableMount(wrapper, scope)
  })

  it('submits routing payload when edited mappings exist', async () => {
    updateInstanceRoutingMock.mockResolvedValueOnce({ success: true })
    const editedMeasurement = {
      point_id: 1,
      routing: {
        channel_id: 3,
        channel_point_id: 4,
        channel_type: 't',
        enabled: true,
      },
    }

    const { result, wrapper, scope } = await mountHost({
      tabOverrides: {
        measurementRouting: {
          getEditedData: vi.fn(() => [editedMeasurement]),
        },
      },
    })
    result.viewModeSwitch.value = true
    result.instanceId.value = 7

    await result.handleSubmit()

    expect(updateInstanceRoutingMock).toHaveBeenCalledWith(7, { routing: [
      expect.objectContaining({
        point_id: 1,
        point_type: 'M',
        channel_id: 3,
        channel_point_id: 4,
        four_remote: 'T',
        enabled: true,
      }),
    ] })
    expect(result.isEditing.value).toBe(false)
    expect(elMessage.success).toHaveBeenCalledWith('Routings updated successfully')

    destroyComposableMount(wrapper, scope)
  })

  it('sends enum-only updates in one request, including clearing all overrides', async () => {
    updateInstanceRoutingMock.mockResolvedValue({ success: true })
    const mEdit = { point_id: 1, enumData: [{ key: '0', value: '10' }] }
    const aEdit = { point_id: 5, enumData: [] }
    const { result, wrapper, scope } = await mountHost({
      tabOverrides: {
        measurementRouting: { getEnumDataEdits: () => [mEdit] },
        actionRouting: { getEnumDataEdits: () => [aEdit] },
      },
    })
    result.viewModeSwitch.value = true
    result.instanceId.value = 7
    result.isEditing.value = true

    await result.handleSubmit()

    expect(updateInstanceRoutingMock).toHaveBeenCalledExactlyOnceWith(7, {
      enumData: [{ ...mEdit, point_type: 'M' }, { ...aEdit, point_type: 'A' }],
    })
    expect(updateMeasurementEnumDataMock).not.toHaveBeenCalled()
    expect(updateActionEnumDataMock).not.toHaveBeenCalled()
    expect(getInstancePointsMock).toHaveBeenCalledWith(7)
    expect(result.isEditing.value).toBe(false)

    destroyComposableMount(wrapper, scope)
  })

  it('keeps drafts and reports fields on 422, then retries both changes together', async () => {
    const fieldErrors = {
      'A.1.routing': ['Invalid channel point'],
      'A.1.enumData.1': ['Control point only accepts 0 or 1'],
    }
    updateInstanceRoutingMock.mockRejectedValueOnce({
      response: {
        status: 422,
        data: { success: false, error: {
          code: 422,
          message: 'Routing or enum validation failed',
          field_errors: fieldErrors,
        } },
      },
    }).mockResolvedValueOnce({ success: true })
    const applyServerErrors = vi.fn((errors) => Object.keys(errors).length > 0)
    const edit = { point_id: 1, enumData: [{ key: '1', value: '22' }] }
    const mapping = {
      point_id: 1,
      routing: { channel_id: 2, channel_type: 'A', channel_point_id: 8, enabled: true },
    }
    const { result, wrapper, scope } = await mountHost({
      tabOverrides: {
        actionRouting: {
          getEnumDataEdits: () => [edit],
          getEditedData: () => [mapping],
          applyServerErrors,
        },
      },
    })
    result.viewModeSwitch.value = true
    result.instanceId.value = 7
    result.isEditing.value = true

    const submit = result.handleSubmit()
    expect(result.submitLoading.value).toBe(true)
    await result.handleSubmit()
    await submit

    const payload = {
      routing: [{ point_id: 1, point_type: 'A', channel_id: 2, four_remote: 'A', channel_point_id: 8, enabled: true }],
      enumData: [{ ...edit, point_type: 'A' }],
    }
    expect(updateInstanceRoutingMock).toHaveBeenCalledExactlyOnceWith(7, payload)
    expect(result.submitLoading.value).toBe(false)
    expect(result.isEditing.value).toBe(true)
    expect(result.activeTab.value).toBe('action')
    expect(applyServerErrors).toHaveBeenLastCalledWith(fieldErrors)
    expect(elMessage.error).toHaveBeenCalledExactlyOnceWith('Routing or enum validation failed')
    expect(getInstancePointsMock).not.toHaveBeenCalled()

    getInstancePointsMock.mockImplementationOnce(async () => {
      expect(result.isEditing.value).toBe(true)
      return { success: true, data: sampleInstancePoints }
    })
    await result.handleSubmit()

    expect(updateInstanceRoutingMock).toHaveBeenNthCalledWith(2, 7, payload)
    expect(getInstancePointsMock).toHaveBeenCalledExactlyOnceWith(7)
    expect(result.isEditing.value).toBe(false)
    expect(result.submitLoading.value).toBe(false)

    destroyComposableMount(wrapper, scope)
  })

  it('loads channels when entering edit mode', async () => {
    const { result, wrapper, scope } = await mountHost()

    await result.handleEdit()

    expect(result.isEditing.value).toBe(true)
    expect(getAllChannelsMock).toHaveBeenCalledTimes(1)
    expect(result.channelsForRouting.value).toEqual([{ id: 1, name: 'Ch-1' }])

    destroyComposableMount(wrapper, scope)
  })

  it('resetHostState restores default tab and clears publish UI', async () => {
    const { result, wrapper, scope } = await mountHost()
    result.isEditing.value = true
    result.isPublish.value = true
    result.viewModeSwitch.value = true
    result.activeTab.value = 'measurement'

    result.resetHostState()

    expect(result.isEditing.value).toBe(false)
    expect(result.isPublish.value).toBe(false)
    expect(result.viewModeSwitch.value).toBe(false)
    expect(result.activeTab.value).toBe('measurement')

    destroyComposableMount(wrapper, scope)
  })
})
