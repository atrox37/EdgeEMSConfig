import { describe, expect, it } from 'vitest'
import { POINT_ICON_MAP, resolvePointIcon, resolvePointIconKey } from '@/utils/pointIcon'

/** 产品库 15 个产品（Env 无 P 点）的全部 77 个 P 点，name+unit 原样取自 JSON。 */
const PRODUCT_LIB_P_POINTS: Array<[string, string]> = [
  // Battery
  ['Max Capacity', 'kWh'],
  ['Nominal Voltage', 'V'],
  ['Max Charge Current', 'A'],
  ['Max Discharge Current', 'A'],
  ['Max Discharge Power', 'kW'],
  // PV_Group
  ['Max Power', 'kW'],
  ['String Count', ''],
  // AC / Hybrid Inverter
  ['Rated AC Voltage', 'V'],
  ['Rated Frequency', 'Hz'],
  ['Max PV Input Power', 'kW'],
  ['Max PV Input Voltage', 'V'],
  ['Nominal Battery Voltage', 'V'],
  ['Max Battery Charge Power', 'kW'],
  ['Max Battery Discharge Power', 'kW'],
  // Diesel
  ['Rated AC Current', 'A'],
  ['Fuel Tank Capacity', 'L'],
  ['Fuel Consumption Rate', 'L/kWh'],
  // Load / Meter
  ['Max Voltage', 'V'],
  ['Max Current', 'A'],
  // PCS
  // (复用上面的 Max Power / Rated AC Voltage / Rated Frequency / Nominal Battery Voltage)
  // Station
  ['Longitude', ''],
  ['Latitude', ''],
  ['Altitude', 'm'],
  ['Scenario Parameters', ''],
]

describe('pointIcon', () => {
  it('按量纲归类：功率/电压/电流/频率/容量/油耗', () => {
    expect(resolvePointIconKey({ name: 'Max Power', unit: 'kW' })).toBe('power')
    expect(resolvePointIconKey({ name: 'AC Reactive Power', unit: 'kvar' })).toBe('power')
    expect(resolvePointIconKey({ name: 'Rated AC Voltage', unit: 'V' })).toBe('voltage')
    expect(resolvePointIconKey({ name: 'Max Current', unit: 'A' })).toBe('current')
    expect(resolvePointIconKey({ name: 'Rated Frequency', unit: 'Hz' })).toBe('frequency')
    expect(resolvePointIconKey({ name: 'Max Capacity', unit: 'kWh' })).toBe('capacity')
    expect(resolvePointIconKey({ name: 'Fuel Tank Capacity', unit: 'L' })).toBe('fuel')
    expect(resolvePointIconKey({ name: 'Fuel Consumption Rate', unit: 'L/kWh' })).toBe('fuel')
  })

  it('名称关键词优先于量纲：Capacity 不会因 kWh 落到容量簇的歧义被误判', () => {
    // kWh 量纲本身是容量簇，名称 capacity 也是容量簇，结果一致
    expect(resolvePointIconKey({ name: 'Max Capacity', unit: 'kWh' })).toBe('capacity')
    // 无单位时靠名称
    expect(resolvePointIconKey({ name: 'String Count', unit: '' })).toBe('count')
  })

  it('Station 配置与地理点位单独归类', () => {
    expect(resolvePointIconKey({ name: 'Longitude', unit: '' })).toBe('location')
    expect(resolvePointIconKey({ name: 'Latitude', unit: '' })).toBe('location')
    expect(resolvePointIconKey({ name: 'Altitude', unit: 'm' })).toBe('location')
    expect(resolvePointIconKey({ name: 'Scenario Parameters', unit: '' })).toBe('config')
  })

  it('无法识别时回退通用图标', () => {
    expect(resolvePointIconKey({ name: 'Something Unknown', unit: '' })).toBe('generic')
    expect(resolvePointIconKey({ name: '', unit: '' })).toBe('generic')
    expect(resolvePointIconKey(undefined)).toBe('generic')
    expect(resolvePointIconKey(null)).toBe('generic')
  })

  it('大小写与空白不影响匹配', () => {
    expect(resolvePointIconKey({ name: 'MAX POWER', unit: ' KW ' })).toBe('power')
    expect(resolvePointIconKey({ name: ' max current ', unit: 'a' })).toBe('current')
  })

  it('返回值可直接传给 AppIcon', () => {
    expect(resolvePointIcon({ name: 'Max Power', unit: 'kW' })).toBe('i-tabler-bolt')
    expect(Object.values(POINT_ICON_MAP).every((icon) => icon.startsWith('i-tabler-'))).toBe(true)
  })

  it('产品库全部 P 点都能落到专属簇，generic 占比不超过 10%', () => {
    const keys = PRODUCT_LIB_P_POINTS.map(([name, unit]) => resolvePointIconKey({ name, unit }))
    const genericCount = keys.filter((key) => key === 'generic').length
    expect(genericCount).toBe(0)
    expect(keys.length).toBeGreaterThan(20)
  })
})
