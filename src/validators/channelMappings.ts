import type { PointInfo } from '@/types/channelConfiguration'
import {
  BYTE_ORDER_64_OPTIONS,
  BYTE_ORDER_OPTIONS,
  CAN_DATA_TYPE_BY_POINT,
} from '@/types/channelConfiguration'
import {
  validateIec61850CtrlModel,
  validateIec61850MappingAddressField,
} from '@/validators/iec61850'

export type PointType = 'T' | 'S' | 'C' | 'A'

export interface MappingValidationContext {
  pointType: PointType
  channelProtocol: string
}

export const DATA_TYPE_BY_POINT: Record<string, string[]> = {
  T: ['int16', 'uint16', 'int32', 'float32', 'uint32', 'int64', 'uint64', 'float64'],
  S: ['int16', 'uint16', 'int32', 'float32', 'uint32', 'int64', 'uint64', 'float64', 'bool'],
  C: ['int16', 'uint16', 'int32', 'float32', 'uint32', 'int64', 'uint64', 'float64', 'bool'],
  A: ['int16', 'uint16', 'int32', 'float32', 'uint32', 'int64', 'uint64', 'float64'],
}

// ─────────────── CAN 映射校验 ───────────────

function validateCanMappingField(item: any, field: string, ctx: MappingValidationContext): string {
  const m = item.protocol_mapping || {}
  const hasCanId = !(m.can_id === undefined || m.can_id === null || m.can_id === '')
  const hasOffset = !(m.byte_offset === undefined || m.byte_offset === null || m.byte_offset === '')
  const hasBitPos = !(
    m.bit_position === undefined ||
    m.bit_position === null ||
    m.bit_position === ''
  )
  const hasBitLen = !(m.bit_length === undefined || m.bit_length === null || m.bit_length === '')
  const hasDataType = !(m.data_type === undefined || m.data_type === null || m.data_type === '')

  const filledCount = [hasCanId, hasOffset, hasBitPos, hasBitLen, hasDataType].filter(
    Boolean,
  ).length
  const isAllEmpty = filledCount === 0
  const isPartial = filledCount > 0 && filledCount < 5

  switch (field) {
    case 'can_id': {
      if (isAllEmpty) return ''
      if (isPartial && !hasCanId) return 'required'
      if (!hasCanId) return ''
      const raw = String(m.can_id).trim()
      const n = raw.startsWith('0x') || raw.startsWith('0X') ? parseInt(raw, 16) : parseInt(raw, 10)
      if (isNaN(n) || n < 0) return 'must be valid CAN ID (decimal or 0x hex)'
      return ''
    }
    case 'can_offset': {
      if (isAllEmpty) return ''
      if (isPartial && !hasOffset) return 'required'
      if (!hasOffset) return ''
      const n = Number(m.byte_offset)
      if (!Number.isInteger(n) || n < 0 || n > 7) return 'must be 0-7'
      return ''
    }
    case 'can_bit_position': {
      if (isAllEmpty) return ''
      if (isPartial && !hasBitPos) return 'required'
      if (!hasBitPos) return ''
      const n = Number(m.bit_position)
      if (!Number.isInteger(n) || n < 0 || n > 7) return 'must be 0-7'
      return ''
    }
    case 'can_bit_length': {
      if (isAllEmpty) return ''
      if (isPartial && !hasBitLen) return 'required'
      if (!hasBitLen) return ''
      const n = Number(m.bit_length)
      if (!Number.isInteger(n) || n < 1 || n > 64) return 'must be 1-64'
      return ''
    }
    case 'can_data_type': {
      if (isAllEmpty) return ''
      if (isPartial && !hasDataType) return 'required'
      if (!hasDataType) return ''
      const allowed = CAN_DATA_TYPE_BY_POINT[ctx.pointType] || []
      if (!allowed.includes(String(m.data_type))) return 'not allowed'
      return ''
    }
    default:
      return ''
  }
}

function validateIec61850MappingField(
  item: any,
  field: string,
  ctx: MappingValidationContext,
): string {
  const m = item.protocol_mapping || {}
  const address = String(m.address ?? '').trim()

  switch (field) {
    case 'iec61850_address': {
      if (!address) return ''
      return validateIec61850MappingAddressField(address)
    }
    case 'ctrl_model': {
      if (ctx.pointType === 'T' || ctx.pointType === 'S') return ''
      if (!address) return ''
      return validateIec61850CtrlModel(m.ctrl_model, ctx.pointType)
    }
    default:
      return ''
  }
}

function validateIec61850MappingRow(point: PointInfo, ctx: MappingValidationContext): boolean {
  if ((point as any).rowStatus === 'deleted') {
    ;(point as any).isInvalid = false
    return true
  }
  const m = point.protocol_mapping as any
  if (!m) {
    ;(point as any).isInvalid = false
    return true
  }

  const address = String(m.address ?? '').trim()
  if (!address) {
    ;(point as any).isInvalid = false
    return true
  }

  if (validateIec61850MappingAddressField(address)) {
    ;(point as any).isInvalid = true
    return false
  }

  if (ctx.pointType === 'C' || ctx.pointType === 'A') {
    if (validateIec61850CtrlModel(m.ctrl_model, ctx.pointType)) {
      ;(point as any).isInvalid = true
      return false
    }
  }

  ;(point as any).isInvalid = false
  return true
}

function validateCanMappingRow(point: PointInfo, ctx: MappingValidationContext): boolean {
  if ((point as any).rowStatus === 'deleted') {
    ;(point as any).isInvalid = false
    return true
  }
  const m = point.protocol_mapping as any
  if (!m) {
    ;(point as any).isInvalid = false
    return true
  }

  const hasCanId = !(m.can_id === undefined || m.can_id === null || m.can_id === '')
  const hasOffset = !(m.byte_offset === undefined || m.byte_offset === null || m.byte_offset === '')
  const hasBitPos = !(
    m.bit_position === undefined ||
    m.bit_position === null ||
    m.bit_position === ''
  )
  const hasBitLen = !(m.bit_length === undefined || m.bit_length === null || m.bit_length === '')
  const hasDataType = !(m.data_type === undefined || m.data_type === null || m.data_type === '')
  const filledCount = [hasCanId, hasOffset, hasBitPos, hasBitLen, hasDataType].filter(
    Boolean,
  ).length

  if (filledCount === 0) {
    ;(point as any).isInvalid = false
    return true
  }

  if (filledCount < 5) {
    ;(point as any).isInvalid = true
    return false
  }

  // 全部填写后进行值校验
  const raw = String(m.can_id).trim()
  const canIdNum =
    raw.startsWith('0x') || raw.startsWith('0X') ? parseInt(raw, 16) : parseInt(raw, 10)
  if (isNaN(canIdNum) || canIdNum < 0) {
    ;(point as any).isInvalid = true
    return false
  }

  const offset = Number(m.byte_offset)
  if (!Number.isInteger(offset) || offset < 0 || offset > 7) {
    ;(point as any).isInvalid = true
    return false
  }

  const bitPos = Number(m.bit_position)
  if (!Number.isInteger(bitPos) || bitPos < 0 || bitPos > 7) {
    ;(point as any).isInvalid = true
    return false
  }

  const bitLen = Number(m.bit_length)
  if (!Number.isInteger(bitLen) || bitLen < 1 || bitLen > 64) {
    ;(point as any).isInvalid = true
    return false
  }

  const allowed = CAN_DATA_TYPE_BY_POINT[ctx.pointType] || []
  if (!allowed.includes(String(m.data_type))) {
    ;(point as any).isInvalid = true
    return false
  }

  ;(point as any).isInvalid = false
  return true
}

export const FC_BY_POINT: Record<string, number[]> = {
  T: [3, 4],
  S: [1, 2, 3, 4],
  C: [5, 15, 6, 16],
  A: [6, 16],
}

export const normalizeType = (v: string | undefined): string => String(v || '').toLowerCase()

export function getMappingByteOrderOptions(item: PointInfo) {
  const t = normalizeType(item.protocol_mapping?.data_type || '')
  if (t === 'bool' || t === 'boolean') return [{ label: 'AB', value: 'AB' }]
  if (t.includes('16'))
    return [
      { label: 'AB', value: 'AB' },
      { label: 'BA', value: 'BA' },
    ]
  if (t.includes('32'))
    return [{ label: 'AB', value: 'AB' }, { label: 'BA', value: 'BA' }, ...BYTE_ORDER_OPTIONS]
  if (t.includes('64'))
    return [
      { label: 'AB', value: 'AB' },
      { label: 'BA', value: 'BA' },
      ...BYTE_ORDER_OPTIONS,
      ...BYTE_ORDER_64_OPTIONS,
    ]
  return BYTE_ORDER_OPTIONS
}

export function canEditMappingBitPosition(item: PointInfo) {
  if (!item.protocol_mapping) return false
  const fc = Number(item.protocol_mapping.function_code)
  const dt = normalizeType(item.protocol_mapping.data_type)
  const isBoolFC = (fc === 3 || fc === 4) && (dt === 'bool' || dt === 'boolean')
  const is16 = dt.includes('16')
  return isBoolFC || is16
}

export function validateMappingField(
  item: any,
  field: string,
  ctx: MappingValidationContext,
): string {
  if (ctx.channelProtocol === 'iec61850') return validateIec61850MappingField(item, field, ctx)
  if (ctx.channelProtocol === 'can') return validateCanMappingField(item, field, ctx)
  if (ctx.channelProtocol === 'di_do' && field !== 'gpio_number') return ''
  const m = item.protocol_mapping || {}

  const hasSlaveId = !(m.slave_id === undefined || m.slave_id === null || m.slave_id === '')
  const hasFunctionCode = !(
    m.function_code === undefined ||
    m.function_code === null ||
    m.function_code === ''
  )
  const hasRegisterAddress = !(m.register_address === undefined || m.register_address === null)
  const hasDataType = !(m.data_type === undefined || m.data_type === null || m.data_type === '')
  const hasByteOrder = !(m.byte_order === undefined || m.byte_order === null || m.byte_order === '')

  const filledFieldsCount = [
    hasSlaveId,
    hasFunctionCode,
    hasRegisterAddress,
    hasDataType,
    hasByteOrder,
  ].filter(Boolean).length

  const isAllEmpty = filledFieldsCount === 0
  const isPartialFill = filledFieldsCount > 0 && filledFieldsCount < 5

  switch (field) {
    case 'gpio_number': {
      if (m.gpio_number === undefined || m.gpio_number === null || m.gpio_number === '') return ''
      const gpio = Number(m.gpio_number)
      if (isNaN(gpio) || !Number.isInteger(gpio) || gpio <= 0) return 'must positive integer'
      return ''
    }
    case 'slave_id': {
      if (isAllEmpty) return ''
      if (isPartialFill && !hasSlaveId) return 'required'
      if (m.slave_id === undefined || m.slave_id === null || m.slave_id === '') return ''
      const sid = Number(m.slave_id)
      if (!Number.isInteger(sid) || sid < 1 || sid > 247) return 'must be 1-247'
      return ''
    }
    case 'function_code': {
      if (isAllEmpty) return ''
      if (isPartialFill && !hasFunctionCode) return 'required'
      if (m.function_code === undefined || m.function_code === null || m.function_code === '')
        return ''
      const allowedFC = FC_BY_POINT[ctx.pointType] || []
      const fc = Number(m.function_code)
      if (!allowedFC.includes(fc)) return 'not allowed'
      return ''
    }
    case 'register_address': {
      if (isAllEmpty) return ''
      if (isPartialFill && !hasRegisterAddress) return 'required'
      if (m.register_address == null || m.register_address === '') return ''
      const ra = Number(m.register_address)
      if (!Number.isInteger(ra) || ra < 0 || ra > 65535) return ' must be 0-65535'
      return ''
    }
    case 'data_type': {
      if (isAllEmpty) return ''
      if (isPartialFill && !hasDataType) return 'required'
      if (m.data_type === undefined || m.data_type === null || m.data_type === '') return ''
      const dt = normalizeType(m.data_type || '')
      const allowDT = DATA_TYPE_BY_POINT[ctx.pointType] || []
      if (!allowDT.includes(dt)) return 'not allowed '
      return ''
    }
    case 'byte_order': {
      if (isAllEmpty) return ''
      if (isPartialFill && !hasByteOrder) return 'required'
      if (m.byte_order === undefined || m.byte_order === null || m.byte_order === '') return ''
      {
        const dt = normalizeType(m.data_type || '')
        if (dt === 'bool' || dt === 'boolean') return ''
      }
      const allowed = getMappingByteOrderOptions(item).map((o: any) =>
        String(o.value).toUpperCase(),
      )
      const cur = String(m.byte_order || '').toUpperCase()
      if (!allowed.includes(cur)) return 'not allowed'
      return ''
    }
    case 'bit_position': {
      // 该字段不可编辑时，直接清空并视为无错误
      if (!canEditMappingBitPosition(item as PointInfo)) {
        if (m.bit_position !== undefined && m.bit_position !== null && m.bit_position !== '') {
          m.bit_position = undefined
        }
        return ''
      }
      if (isAllEmpty) return ''
      const rawBp = m.bit_position
      if (rawBp === undefined || rawBp === null || rawBp === '') {
        if (isPartialFill || filledFieldsCount === 5) return 'required'
        return ''
      }
      const n = Number(rawBp)
      if (!Number.isInteger(n) || n < 0 || n > 15) return 'must be 0-15 when provided'
      return ''
    }
    default:
      return ''
  }
}

export function validateMappingRow(point: PointInfo, ctx: MappingValidationContext): boolean {
  if (ctx.channelProtocol === 'iec61850') return validateIec61850MappingRow(point, ctx)
  if (ctx.channelProtocol === 'can') return validateCanMappingRow(point, ctx)
  if ((point as any).rowStatus === 'deleted') {
    ;(point as any).isInvalid = false
    return true
  }
  const m = point.protocol_mapping as any
  if (ctx.channelProtocol === 'di_do') {
    const gpio = m?.gpio_number
    const hasValue = !(gpio === undefined || gpio === null || gpio === '')
    if (hasValue) {
      const gpioNum = Number(gpio)
      if (isNaN(gpioNum) || !Number.isInteger(gpioNum) || gpioNum <= 0) {
        ;(point as any).isInvalid = true
        return false
      }
    }
    ;(point as any).isInvalid = false
    return true
  }
  if (!m) {
    ;(point as any).isInvalid = false
    return true
  }

  const hasSlaveId = !(m.slave_id === undefined || m.slave_id === null || m.slave_id === '')
  const hasFunctionCode = !(
    m.function_code === undefined ||
    m.function_code === null ||
    m.function_code === ''
  )
  const hasRegisterAddress = !(m.register_address === undefined || m.register_address === null)
  const hasDataType = !(m.data_type === undefined || m.data_type === null || m.data_type === '')
  const hasByteOrder = !(m.byte_order === undefined || m.byte_order === null || m.byte_order === '')

  const filledFieldsCount = [
    hasSlaveId,
    hasFunctionCode,
    hasRegisterAddress,
    hasDataType,
    hasByteOrder,
  ].filter(Boolean).length
  const isPartialFill = filledFieldsCount > 0 && filledFieldsCount < 5
  if (isPartialFill) {
    ;(point as any).isInvalid = true
    return false
  }

  // 五个主映射字段均为空时，视为“未配置”，不判定为无效
  if (filledFieldsCount === 0) {
    if (
      !canEditMappingBitPosition(point) &&
      m.bit_position !== undefined &&
      m.bit_position !== null &&
      m.bit_position !== ''
    ) {
      m.bit_position = undefined
    }
    ;(point as any).isInvalid = false
    return true
  }

  const slaveId = Number(m.slave_id)
  if (!Number.isInteger(slaveId) || slaveId < 1 || slaveId > 247) {
    ;(point as any).isInvalid = true
    return false
  }

  const dt = normalizeType(m.data_type || '')
  const allowDT = DATA_TYPE_BY_POINT[ctx.pointType] || []
  if (!allowDT.includes(dt)) {
    ;(point as any).isInvalid = true
    return false
  }

  const allowedFC = FC_BY_POINT[ctx.pointType] || []
  const fc = Number(m.function_code)
  if (!allowedFC.includes(fc)) {
    ;(point as any).isInvalid = true
    return false
  }

  const ra = Number(m.register_address)
  if (!Number.isInteger(ra) || ra < 0 || ra > 65535) {
    ;(point as any).isInvalid = true
    return false
  }

  const allowedOrders = getMappingByteOrderOptions(point).map((o: any) =>
    String(o.value).toUpperCase(),
  )
  const cur = String(m.byte_order || '').toUpperCase()
  if (!allowedOrders.includes(cur)) {
    ;(point as any).isInvalid = true
    return false
  }

  const canEdit = canEditMappingBitPosition(point)
  if (canEdit) {
    const bp = Number(m.bit_position)
    if (!Number.isInteger(bp) || bp < 0 || bp > 15) {
      ;(point as any).isInvalid = true
      return false
    }
  } else {
    // 不可编辑时统一清空，不再允许保留 0 或其他值
    if (m.bit_position !== undefined && m.bit_position !== null && m.bit_position !== '') {
      m.bit_position = undefined
    }
  }

  ;(point as any).isInvalid = false
  return true
}
