import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Request } from '@/utils/request'
import {
  executeAction,
  updateActionEnumData,
  updateMeasurementEnumData,
  updateInstanceRouting,
} from '../devicesManagement'

vi.mock('@/utils/request', () => ({
  Request: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
  },
}))

describe('devicesManagement enum API', () => {
  beforeEach(() => vi.clearAllMocks())

  it('枚举动作提交 enum_key，数值动作仍提交 value', async () => {
    await executeAction(200, { point_id: '1', enum_key: '1' })
    await executeAction(200, { point_id: '1', value: 22 })
    expect(Request.post).toHaveBeenNthCalledWith(1, '/modApi/api/instances/200/action', {
      point_id: '1',
      enum_key: '1',
    })
    expect(Request.post).toHaveBeenNthCalledWith(2, '/modApi/api/instances/200/action', {
      point_id: '1',
      value: 22,
    })
  })

  it('M/A 枚举覆盖值走各自的 enum-data PUT 接口', async () => {
    const body = { enumData: [{ key: '2', value: '22' }] }
    await updateMeasurementEnumData(200, 3, body)
    await updateActionEnumData(200, '1', { enumData: [] })
    expect(Request.put).toHaveBeenNthCalledWith(
      1,
      '/modApi/api/instances/200/measurements/3/enum-data',
      body,
    )
    expect(Request.put).toHaveBeenNthCalledWith(
      2,
      '/modApi/api/instances/200/actions/1/enum-data',
      { enumData: [] },
    )
  })
  it('sends the new object to modsrv and preserves the legacy array request', async () => {
    const routing = [
      {
        point_id: 1,
        point_type: 'A' as const,
        channel_id: 2,
        four_remote: 'A',
        channel_point_id: 8,
        enabled: true,
      },
    ]
    const body = { routing, enumData: [{ point_id: 1, point_type: 'A' as const, enumData: [] }] }
    await updateInstanceRouting(200, body)
    await updateInstanceRouting(200, routing)

    expect(Request.put).toHaveBeenNthCalledWith(1, '/modApi/api/instances/200/routing', body, {
      requireSuccess200: true,
      showErrorMessage: false,
    })
    expect(Request.put).toHaveBeenNthCalledWith(2, '/ruleApi/api/instances/200/routing', routing)
  })
})
