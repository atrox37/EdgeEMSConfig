import type { InjectionKey, Ref } from "vue";
import type { ProductMeasurement } from "@/types/deviceConfiguration";
import {
  formatEnumReading,
  isDefaultDisplay,
  isEnumPoint,
  isMonitorVisible,
} from "@/utils/pointEnum";
import {
  formatRealtimePointValue,
  normalizePointTimestamp,
} from "@/utils/pointRealtime";

export interface RealtimeBinding {
  productName: string;
  instanceId?: number | null;
}

export interface RealtimePoint {
  id: number;
  name: string;
  value: string;
  unit: string;
}

export interface RealtimeCardData {
  points: RealtimePoint[];
  loading: boolean;
  error: boolean;
}

export interface TopologyRealtimeContext {
  connected: Readonly<Ref<boolean>>;
  ready: Readonly<Ref<boolean>>;
  getCardData: (binding: RealtimeBinding) => RealtimeCardData;
  retryProduct: (productName: string) => void;
}

export const TOPOLOGY_REALTIME_KEY: InjectionKey<TopologyRealtimeContext> =
  Symbol("topologyRealtime");

/** 默认重点展示：monitorVisible 不为 "false" 且 isDisplay 为 "true"。 */
export function defaultMeasurements(
  points: ProductMeasurement[],
): ProductMeasurement[] {
  return points.filter(
    (point) => isMonitorVisible(point.attr) && isDefaultDisplay(point.attr),
  );
}

/** 枚举点的 inst M 推送值是枚举 key，按产品定义换成标签；普通点保持数值格式。 */
export function formatRealtimeValue(
  raw: unknown,
  timestamp: unknown,
  point?: Pick<ProductMeasurement, "type" | "enumData">,
): string {
  if (point && isEnumPoint(point)) {
    return formatEnumReading(
      point,
      normalizePointTimestamp(timestamp) === undefined ? null : raw,
    );
  }
  return formatRealtimePointValue(raw, timestamp);
}
