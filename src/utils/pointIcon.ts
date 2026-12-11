/**
 * P 点位（铭牌参数）图标映射。
 *
 * 产品库 77 个 P 点去重后只有 23 种，按单位/名称归为 10 个语义簇，
 * 覆盖 93% 的「功率 / 电压 / 频率 / 电流」。点位 ID 在各产品间不通用
 * （Max Power 在 Meter 是 P4、其他产品是 P1），因此只按名称与单位匹配。
 */

export type PointIconKey =
  | 'power'
  | 'voltage'
  | 'current'
  | 'frequency'
  | 'capacity'
  | 'fuel'
  | 'count'
  | 'location'
  | 'config'
  | 'generic'

/** 语义簇 → tabler 图标名（经 @iconify-json/tabler 校验存在）。 */
export const POINT_ICON_MAP: Record<PointIconKey, string> = {
  power: 'i-tabler-bolt',
  voltage: 'i-tabler-plug',
  current: 'i-tabler-activity',
  frequency: 'i-tabler-wave-sine',
  capacity: 'i-tabler-battery-4',
  fuel: 'i-tabler-gas-station',
  count: 'i-tabler-stack-2',
  location: 'i-tabler-map-pin',
  config: 'i-tabler-adjustments',
  generic: 'i-tabler-tag',
}

/** 量纲 → 语义簇。P 点位优先级最高，无单位点位再走名称匹配。 */
const UNIT_ICON: Record<string, PointIconKey> = {
  kw: 'power',
  kvar: 'power',
  v: 'voltage',
  a: 'current',
  hz: 'frequency',
  kwh: 'capacity',
  l: 'fuel',
  'l/kwh': 'fuel',
}

/** 无单位/无匹配量纲时按名称关键词识别。顺序敏感：先具体后宽泛。 */
const NAME_ICON_RULES: Array<{ pattern: RegExp; icon: PointIconKey }> = [
  { pattern: /scenario|parameter|setting/i, icon: 'config' },
  { pattern: /fuel|consumption/i, icon: 'fuel' },
  { pattern: /count/i, icon: 'count' },
  { pattern: /longitude|latitude|altitude|location|coordinate/i, icon: 'location' },
  { pattern: /capacity/i, icon: 'capacity' },
]

export interface PointIconSource {
  name?: string | null
  unit?: string | null
}

/** 返回点位的语义簇；无法识别时落到 generic（通用图标）。 */
export function resolvePointIconKey(point: PointIconSource | null | undefined): PointIconKey {
  const name = String(point?.name ?? '').trim()
  const unit = String(point?.unit ?? '')
    .trim()
    .toLowerCase()

  const byName = NAME_ICON_RULES.find((rule) => rule.pattern.test(name))
  if (byName) return byName.icon

  const byUnit = UNIT_ICON[unit]
  if (byUnit) return byUnit

  return 'generic'
}

/** 返回点位图标名，可直接传给 AppIcon 的 name。 */
export function resolvePointIcon(point: PointIconSource | null | undefined): string {
  return POINT_ICON_MAP[resolvePointIconKey(point)]
}
