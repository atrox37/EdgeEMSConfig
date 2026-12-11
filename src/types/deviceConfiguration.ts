// // 设备配置相关类型定义

// // 关联点类型
// export interface RelatedPoint {
//   id: number
//   name: string
//   type: string
// }

// // 量测属性类型
// export interface MeasurementProperty {
//   id: number
//   name: string
//   dataType: string
//   unit: string
//   defaultValue: string
//   required: boolean
//   relatedPoints: RelatedPoint[]
// }

// // 控制属性类型
// export interface ControlProperty {
//   id: number
//   name: string
//   dataType: string
//   controlType: string
//   unit: string
//   defaultValue: string
//   required: boolean
//   relatedPoints: RelatedPoint[]
// }

// // 设备模型类型
// export interface Model {
//   id: number
//   name: string
//   description: string
//   measurementProperties: MeasurementProperty[]
//   controlProperties: ControlProperty[]
//   activePropertyTab: string // 用于控制属性标签页的激活状态
//   originalMeasurementData?: MeasurementProperty[] // 量测属性原始数据备份
//   originalControlData?: ControlProperty[] // 控制属性原始数据备份
//   isEditingMeasurement?: boolean
//   isEditingControl?: boolean
// }

// // 模型表单类型
// export interface ModelForm {
//   name: string
//   description: string
// }

// // 对话框暴露类型
// export interface DialogExpose {
//   dialogVisible: boolean
// }

// // 属性类型
// export interface property {
//   id: number
//   name: string
//   dataType: string
//   unit: string
//   defaultValue: string
//   required: boolean
//   controlType?: string
//   relatedPoints: RelatedPoint[]
// }

// // 组件Props类型
// export interface Props {
//   properties: property[]
//   isEditing: boolean
//   onUpdate: (properties: property[]) => void
// }
export interface DeviceInstanceBasic {
  instance_id: number
  instance_name: string
  product_name: string
}

/** 枚举选项：key/label 来自产品定义，value 是实例配置的设备实际值（模板中通常为空字符串）。 */
export interface PointEnumOption {
  key: string
  label: string
  value: string
}

/** 测量点展示标记，均为字符串标志（"true"/"false"）。 */
export interface PointMeasurementAttr {
  monitorVisible?: string
  isDisplay?: string | boolean
  displayGroup?: string
  [key: string]: unknown
}

/** 点位通用的类型与枚举元数据，type 为 "enum" 时 enumData 有效。 */
export interface PointTypeMeta {
  type?: string
  enumData?: PointEnumOption[]
}

/** 产品模板中的测量定义，保留产品 JSON 的默认展示标记。 */
export interface ProductMeasurement extends PointTypeMeta {
  measurement_id: number
  name: string
  unit: string | null
  description?: string | null
  options?: string[]
  attr?: PointMeasurementAttr | null
}

export interface ProductAction extends PointTypeMeta {
  action_id: number
  name: string
  unit: string | null
  description?: string | null
}

export interface ProductProperty extends PointTypeMeta {
  property_id: number
  name: string
  unit: string | null
  description?: string | null
  options?: string[]
}

export interface ProductPointsResponse {
  product: Pick<ProductListItem, 'product_name' | 'displayName' | 'type' | 'description' | 'topology'> & {
    measurements: ProductMeasurement[]
    actions?: ProductAction[]
    properties?: ProductProperty[]
  }
}

/** PUT .../{measurements|actions}/{point_id}/enum-data 请求体；省略的选项恢复模板值，[] 清除全部覆盖。 */
export interface EnumDataUpdateRequest {
  enumData: Array<Pick<PointEnumOption, 'key' | 'value'>>
}

export interface EnumDataUpdateResponse {
  enumData: PointEnumOption[]
}

/** POST /api/instances/{id}/action：value 与 enum_key 二选一。 */
export type ExecuteActionRequest =
  | { point_id: string; value: string | number }
  | { point_id: string; enum_key: string | number }

export interface ExecuteActionResponse {
  message: string
  instance_id: number
  point_id: string
  value: number
}

/** GET /api/instances/list 返回的实例条目。 */
export interface DeviceInstanceListItem {
  id: number
  name: string
  product_name: string
}

export interface DeviceInstanceListResponse {
  list: DeviceInstanceListItem[]
}
export interface AddDeviceInstanceDetail {
  instance_name: string
  product_name: string
  properties: {
    [key: string]: string | number
  }
}
export interface DeviceInstanceDetail extends DeviceInstanceBasic {
  properties: Record<string, unknown>
}
export interface DeviceInstanceDetailResponse {
  instance: DeviceInstanceDetail
}
// 量测配置信息
export interface MeasurementConfig {
  id: string
  name: string
  value: string | number
  config: {
    channelName: string
    channelType: string
    point: string
    setting: boolean
  }
}

// 动作配置信息
export interface ActionConfig {
  id: string
  name: string
  config: {
    channelName: string
    channelType: string
    point: string
    setting: boolean
  }
}
export interface InstanceMappingItem {
  channel: {
    four_remote: string
    id: number
    point_id: number
  }
  description: string
  enabled: boolean
  point_id: number
}
export interface InstanceMappingList {
  measurement: InstanceMappingItem[]
  action: InstanceMappingItem[]
}
// 产品选项
export interface ProductOption {
  value: string
  label: string
}

// 产品列表
export interface ProductTopologyConnectionRule {
  /** 同一规则分组允许连接的对端产品名。 */
  products: string[]
  /** 保存拓扑时要求的最少对端实例数。 */
  min: number
  /** 最大对端实例数；null 表示不设产品级上限。 */
  max?: number | null
}

export interface ProductTopology {
  image?: string | null
  description?: string | null
  connections?: ProductTopologyConnectionRule[]
}

export interface ProductListItem {
  product_name: string
  displayName?: string | null
  type?: string
  description?: string | null
  defaultDisplayMeasureIds?: number[]
  /** null/undefined 表示该产品不能放入拓扑编辑器；不影响创建实例。 */
  topology?: ProductTopology | null
}
export interface ProductListResponse {
  count: number
  products: ProductListItem[]
}
export interface InstancePointRouting {
  channel_id: number
  channel_point_id: number
  channel_type: 'T' | 'S' | 'C' | 'A'
  enabled: boolean
  channel_name: string
  channel_point_name: string
}
//点位信息
export interface InstancePointItem extends PointTypeMeta {
  point_index: number
  name: string
  unit: string
  description: string
  routing?: InstancePointRouting
}

export interface InstanceActionItem extends InstancePointItem {
  action_id: number
}
export interface InstanceMeasurementItem extends InstancePointItem {
  measurement_id: number
  attr?: PointMeasurementAttr | null
}
export interface InstancePropertyItem extends InstancePointItem {
  property_id: number
}
export interface InstancePointList {
  actions: {
    [key: string]: InstanceActionItem
  }
  measurements: {
    [key: string]: InstanceMeasurementItem
  }
  properties: {
    [key: string]: InstancePropertyItem
  }
}
