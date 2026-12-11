import { Request, type RequestConfig } from '@/utils/request'
import type { ApiResponse } from '@/types/user'
import type {
  DeviceInstanceBasic,
  DeviceInstanceDetailResponse,
  ProductListResponse,
  DeviceInstanceDetail,
  AddDeviceInstanceDetail,
  InstancePointList,
  InstanceMappingList,
  DeviceInstanceListResponse,
  ProductPointsResponse,
  ExecuteActionRequest,
  ExecuteActionResponse,
  EnumDataUpdateRequest,
  EnumDataUpdateResponse,
} from '@/types/deviceConfiguration'

export const getInstanceDetail = (
  instanceId: number,
): Promise<ApiResponse<DeviceInstanceDetailResponse>> => {
  return Request.get(`/modApi/api/instances/${instanceId}`)
}
/*
获取产品列表
*/
export interface ProductListQuery {
  topology_enabled?: boolean
}

export const getProducts = (
  params?: ProductListQuery,
  options?: Pick<RequestConfig, 'showErrorMessage' | 'skipGlobalLoading'>,
): Promise<ApiResponse<ProductListResponse>> => {
  return Request.get('/modApi/api/products', params, options)
}

/** 获取产品点位及默认展示元数据。 */
export const getProductPoints = (
  productName: string,
  options?: Pick<RequestConfig, 'skipGlobalLoading'>,
): Promise<ApiResponse<ProductPointsResponse>> => {
  return Request.get(`/modApi/api/products/${encodeURIComponent(productName)}/points`, undefined, {
    showErrorMessage: false,
    ...options,
  })
}
export const createInstance = (data: AddDeviceInstanceDetail) => {
  return Request.post('/modApi/api/instances', data)
}
export const updateInstance = (
  data: Pick<DeviceInstanceBasic, 'instance_id'> &
    Partial<Pick<DeviceInstanceDetail, 'instance_name' | 'properties'>>,
): Promise<ApiResponse<DeviceInstanceDetailResponse>> => {
  return Request.put(`/modApi/api/instances/${data.instance_id}`, data)
}
/*
获取设备实例点位
*/
export const getInstancePoints = (instanceId: number): Promise<ApiResponse<InstancePointList>> => {
  return Request.get(`/modApi/api/instances/${instanceId}/points`)
}

/** 执行动作：数值动作传 value，枚举动作传 enum_key（后端按实例配置换算实际值）。 */
export const executeAction = (
  instanceId: number,
  data: ExecuteActionRequest,
): Promise<ApiResponse<ExecuteActionResponse>> => {
  return Request.post(`/modApi/api/instances/${instanceId}/action`, data)
}

/** 替换测量点的整套实例枚举覆盖值；省略的选项恢复模板值，[] 清除全部覆盖。 */
export const updateMeasurementEnumData = (
  instanceId: number,
  pointId: number | string,
  data: EnumDataUpdateRequest,
): Promise<ApiResponse<EnumDataUpdateResponse>> => {
  return Request.put(
    `/modApi/api/instances/${instanceId}/measurements/${encodeURIComponent(String(pointId))}/enum-data`,
    data,
  )
}

/** 替换动作点的整套实例枚举覆盖值；省略的选项恢复模板值，[] 清除全部覆盖。 */
export const updateActionEnumData = (
  instanceId: number,
  pointId: number | string,
  data: EnumDataUpdateRequest,
): Promise<ApiResponse<EnumDataUpdateResponse>> => {
  return Request.put(
    `/modApi/api/instances/${instanceId}/actions/${encodeURIComponent(String(pointId))}/enum-data`,
    data,
  )
}

/** 下发测量值 */
export const executeMeasurement = (
  instanceId: number,
  data: { point_id: string; value: number },
): Promise<ApiResponse<any>> => {
  return Request.post(`/modApi/api/instances/${instanceId}/measurement`, data)
}

/** 更新/写入单个属性值 */
export const upsertInstanceProperty = (
  instanceId: number,
  propertyId: number,
  data: { value: unknown },
): Promise<ApiResponse<any>> => {
  return Request.put(`/modApi/api/instances/${instanceId}/properties/${propertyId}`, data)
}

/** 获取设备实例点位映射 */
export const getInstanceMappings = (
  instanceId: number,
): Promise<ApiResponse<InstanceMappingList>> => {
  return Request.get(`/modApi/api/instances/${instanceId}/routing`)
}

/** 按新结构批量更新设备实例映射 */
export const updateInstanceMappings = (
  instanceId: number,
  data: { mappings: any[] },
): Promise<ApiResponse<any>> => {
  return Request.put(`/modApi/api/instances/${instanceId}/mappings`, data)
}

export interface InstanceRoutingItem {
  channel_id: number
  channel_point_id: number
  four_remote: string
  point_id: number
  point_type: 'M' | 'A'
  enabled: boolean
}

interface InstanceRoutingUpdate {
  routing?: InstanceRoutingItem[]
  enumData?: Array<EnumDataUpdateRequest & Pick<InstanceRoutingItem, 'point_id' | 'point_type'>>
}

interface InstanceRoutingUpdateResult {
  message: string
  routing_updated: number
  enum_points_updated: number
}

export type RoutingFieldErrors = Record<string, string[]>

export const updateInstanceRouting = (
  instanceId: number,
  data: InstanceRoutingItem[] | InstanceRoutingUpdate,
): Promise<ApiResponse<InstanceRoutingUpdateResult>> => {
  const path = `/api/instances/${instanceId}/routing`
  if (Array.isArray(data)) return Request.put(`/ruleApi${path}`, data)
  return Request.put(`/modApi${path}`, data, {
    requireSuccess200: true,
    showErrorMessage: false,
  })
}

export const getAllInstances = (config?: RequestConfig): Promise<ApiResponse<DeviceInstanceListResponse>> => {
  return Request.get('/modApi/api/instances/list', { page: 1, page_size: 1000 }, config)
}

/** 批量获取实例信息（用于回显优化） */
export const getInstancesByIds = (ids: number[]) => {
  if (!ids || ids.length === 0) {
    return Promise.resolve({ success: true, data: { list: [] } })
  }
  const idsParam = ids.join(',')
  return Request.get(`/modApi/api/instances/search`, { ids: idsParam })
}

/** 获取实例关联的通道ID汇总（用于拓扑节点自动回填 channelIds） */
export const getInstanceChannelSummary = (
  instanceId: number,
): Promise<ApiResponse<{ instanceId: number; channelIds: number[]; channelNames?: string[]; routingCount?: number }>> => {
  return Request.get(`/modApi/api/instances/${instanceId}/channel-summary`)
}
