import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import {
  cloneDeviceRoutingEditRow,
  useDeviceRoutingEditor,
  type DeviceRoutingEditRow,
} from '@/composables/deviceRouting/useDeviceRoutingEditor'

const baselineRow = {
  measurement_id: 1,
  name: 'Run State',
  type: 'enum',
  routing: { channel_id: 1, channel_point_id: 2, channel_type: 'T', enabled: true },
  enumData: [
    { key: '0', label: 'Stop', value: '' },
    { key: '1', label: 'Run', value: '5' },
  ],
}

function setup() {
  const editPoints = ref<DeviceRoutingEditRow[]>([cloneDeviceRoutingEditRow(baselineRow)])
  const editor = useDeviceRoutingEditor({
    category: () => 'measurement',
    isEditing: () => true,
    channels: () => [{ id: 1, name: 'Ch-1' }],
    originalPoints: () => [baselineRow],
    editPoints,
  })
  return { editor, row: editPoints.value[0] }
}

describe('useDeviceRoutingEditor enum mapping', () => {
  it('clones enumData so drafts do not mutate the baseline', () => {
    const { row } = setup()
    row.enumData![0].value = '9'
    expect(baselineRow.enumData[0].value).toBe('')
  })

  it('marks enum value edits as modified and submits only non-empty values', () => {
    const { editor, row } = setup()
    row.enumData![0].value = ' 3 '
    row.enumData![1].value = ''
    editor.onRoutingFieldChange(row, 'enum_data')

    expect(row.rowStatus).toBe('modified')
    expect(editor.getEditedData()).toEqual([])
    expect(editor.getEnumDataEdits()).toEqual([
      { point_id: 1, enumData: [{ key: '0', value: '3' }] },
    ])
  })

  it('flags duplicate device values on measurement enum points', () => {
    const { editor, row } = setup()
    row.enumData![0].value = '5'
    editor.onRoutingFieldChange(row, 'enum_data')

    expect(row.isInvalid).toBe(true)
    expect(editor.getRoutingFieldError(row, 'enum_data')).toContain('5')
  })

  it('limits action enum values to 0/1 when bound to a control (C) point', () => {
    const actionRow = {
      action_id: 1,
      name: 'Start',
      type: 'enum',
      routing: { channel_id: 1, channel_point_id: 2, channel_type: 'C', enabled: true },
      enumData: [{ key: '1', label: 'Start', value: '' }],
    }
    const editPoints = ref<DeviceRoutingEditRow[]>([cloneDeviceRoutingEditRow(actionRow)])
    const editor = useDeviceRoutingEditor({
      category: () => 'action',
      isEditing: () => true,
      channels: () => [{ id: 1, name: 'Ch-1' }],
      originalPoints: () => [actionRow],
      editPoints,
    })
    const row = editPoints.value[0]

    row.enumData![0].value = '22'
    editor.onRoutingFieldChange(row, 'enum_data')
    expect(row.isInvalid).toBe(true)
    expect(editor.getRoutingFieldError(row, 'enum_data')).toContain('0 or 1')

    row.routing!.channel_type = 'A'
    editor.onRoutingFieldChange(row, 'channel_type')
    expect(row.isInvalid).toBe(false)

    row.enumData![0].value = 'abc'
    editor.onRoutingFieldChange(row, 'enum_data')
    expect(editor.getRoutingFieldError(row, 'enum_data')).toContain('numeric')
  })

  it('submits an empty override list when all values are cleared', () => {
    const { editor, row } = setup()
    row.enumData![1].value = ''
    editor.onRoutingFieldChange(row, 'enum_data')

    expect(editor.getEnumDataEdits()).toEqual([{ point_id: 1, enumData: [] }])
  })

  it('maps validation errors to the matching point and exact option key', () => {
    const { editor, row } = setup()
    const affected = editor.applyServerErrors({
      'M.1.routing': ['Invalid target'],
      'M.1.enumData.1.2': ['Invalid value', 'Check the template'],
      'A.1.enumData.1': ['Other table'],
      'M.9.routing': ['Other row'],
    })

    expect(affected).toEqual([row])
    expect(row.isInvalid).toBe(true)
    expect(row.serverErrors).toEqual({
      routing: 'Invalid target',
      'enumData.1.2': 'Invalid value · Check the template',
    })
    expect(editor.validateRoutingValidity(row)).toBe(true)
    expect(row.isInvalid).toBe(true)

    editor.onRoutingFieldChange(row, 'enum_data', '1.2')
    expect(row.serverErrors).toEqual({ routing: 'Invalid target' })
    expect(row.isInvalid).toBe(true)

    editor.onRoutingFieldChange(row, 'channel_point_id')
    expect(row.serverErrors).toEqual({})
    expect(row.isInvalid).toBe(false)
  })
})
