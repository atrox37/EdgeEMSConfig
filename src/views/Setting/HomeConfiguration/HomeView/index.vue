<template>
  <div class="voltage-class home" :class="{ 'home--editing': props.isEditing }">
    <div class="home-left">
      <div class="home-left-top">
        <div
          v-for="item in energyDashboardList"
          :key="item.pointId"
          class="configurable-card home-left-top-item"
          :class="{ 'edit-ring': props.isEditing }"
          @click="onCardClick(String(item.pointId), item.title)"
        >
          <EnergyCard
            :title="getPointLabel(String(item.pointId), item.title)"
            :icon="getPointIcon(String(item.pointId), item.icon)"
            :value="item.value"
            :unit="getPointUnit(String(item.pointId), (item as any).unit ?? '')"
          />
        </div>
      </div>
      <div class="home-left-middle">
        <HomeBg
          :data="tuopuData"
          :isEditing="props.isEditing"
          :pointConfigs="props.pointConfigs"
          @metricClick="(p) => onCardClick(p.id, p.title)"
        />
      </div>
      <div class="home-left-bottom">
        <div class="home-left-LineChart">
          <ModuleCard class="vt-module-panel" title="Power Curve">
            <LineChart
              :xAxiosOption="xAxiosOption"
              :yAxiosOption="lineChartYAxiosOption"
              :series="lineChartSeries"
            />
          </ModuleCard>
        </div>
        <div class="home-left-EnergyChart">
          <ModuleCard class="vt-module-panel" title="Energy Chart">
            <StackedBarChart
              :xAxiosOption="xAxiosOption"
              :yAxiosOption="yAxiosOption"
              :series="exampleSeries"
            />
          </ModuleCard>
        </div>
      </div>
    </div>
    <div class="home-right">
      <div class="home-station">
        <ModuleCard class="vt-module-panel" title="Station Information">
          <div class="home-stationList">
            <div v-for="item in stationInfoList" :key="item.pointId" class="home-stationItem">
              <div
                class="configurable-card"
                :class="{ 'edit-ring': props.isEditing }"
                @click.stop="onCardClick(String(item.pointId), item.title)"
              >
                <EnergyCard
                  :title="getPointLabel(String(item.pointId), item.title)"
                  :icon="getPointIcon(String(item.pointId), item.icon)"
                  :value="item.value"
                  :unit="getPointUnit(String(item.pointId), (item as any).unit ?? '')"
                />
              </div>
            </div>
          </div>
        </ModuleCard>
      </div>
      <div class="home-device">
        <ModuleCard class="vt-module-panel" title="Device Information">
          <template #extra>
            <span class="home-device-health__total">{{ deviceHealthTotal }} devices</span>
          </template>
          <div class="home-device-health">
            <ul class="home-device-health__groups">
              <li
                v-for="group in deviceHealthGroups"
                :key="group.label"
                class="home-device-health__group"
              >
                <span class="home-device-health__glyph">
                  <img :src="group.icon" alt="" />
                </span>
                <span class="home-device-health__label">{{ group.label }}</span>
                <span class="home-device-health__dots">
                  <span
                    v-for="(state, index) in group.states"
                    :key="`${group.label}-${index}`"
                    class="home-device-health__dot"
                    :class="`is-${state}`"
                  />
                </span>
                <span class="home-device-health__count">
                  <strong>{{ group.connected }}</strong>/{{ group.total }}
                </span>
              </li>
            </ul>
          </div>
        </ModuleCard>
      </div>
      <div class="home-alarms">
        <ModuleCard class="vt-module-panel" title="Alarm Information">
          <div class="home-alarmsList">
            <div class="home-alarmsEmpty">No current alarms</div>
          </div>
        </ModuleCard>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { EnergyCard } from '@/types/home'
import { computed, reactive } from 'vue'

import ModuleCard from '@/components/card/ModuleCard.vue'
import StackedBarChart from '@/components/charts/StackedBarChart.vue'
import LineChart from '@/components/charts/lineChart.vue'

// import alterL1 from '@/assets/icons/home-alter-L1.svg'
// import alterL2 from '@/assets/icons/home-alter-L2.svg'
// import alterL3 from '@/assets/icons/home-alter-L3.svg'

import deviceHybridInverter from '@/assets/images/device-HybridInverter.png'
import deviceBattery from '@/assets/images/device-Battery.png'
import deviceDiesel from '@/assets/images/device-Diesel.png'
import deviceMeter from '@/assets/images/device-Meter.png'
import deviceLoad from '@/assets/images/device-ThreePhaseLoad.png'

import iconPvEnergy from '@/assets/icons/icon-pv-energy.svg'
import iconDieselEnergy from '@/assets/icons/icon-diesel-energy.svg'
import iconEnergyUsed from '@/assets/icons/icon-energy-used.svg'
import iconSavingBilling from '@/assets/icons/icon-saving-billing.svg'
import iconEssEnergy from '@/assets/icons/icon-ess-energy.svg'
// import tuopuSvg from '@/assets/icons/home-tuopu.svg'
// import tuopu from '@/assets/icons/tuopu.svg'

import HomeBg from './HomeBg.vue'
import { getIconUrl } from '../iconOptions'
import { HOMEPAGE_POINT_IDS } from '@/types/homeConfiguration'

const props = withDefaults(
  defineProps<{
    isEditing?: boolean
    pointConfigs?: Record<string, { label: string; unit: string; icon?: string }>
  }>(),
  {
    isEditing: false,
  },
)

interface PointRecord {
  id: string
  module: string
  context?: string
  defaultLabel: string
  defaultUnit: string
  defaultIcon?: string
}

const emit = defineEmits<{
  (e: 'cardClick', payload: { id: string; title: string }): void
  (e: 'pointsReady', points: PointRecord[]): void
}>()

const onCardClick = (id: string, title: string) => {
  if (!props.isEditing) return
  emit('cardClick', { id, title })
}

const getPointLabel = (id: string, fallback: string): string => {
  return props.pointConfigs?.[id]?.label ?? fallback
}

const getPointUnit = (id: string, fallback: string): string => {
  return props.pointConfigs?.[id]?.unit ?? fallback
}

const getPointIcon = (id: string, fallback: string): string => {
  const iconName = props.pointConfigs?.[id]?.icon
  if (iconName) {
    const url = getIconUrl(iconName)
    if (url) return url
  }
  return fallback
}

const buildPointRecords = () => {
  const points: PointRecord[] = []

  for (const item of energyDashboardList) {
    points.push({
      id: String(item.pointId),
      module: 'Energy Dashboard',
      defaultLabel: String(item.title),
      defaultUnit: String((item as any).unit ?? ''),
      defaultIcon: (item as any).iconName,
    })
  }

  for (const item of stationInfoList) {
    points.push({
      id: String(item.pointId),
      module: 'Station Information',
      defaultLabel: String(item.title),
      defaultUnit: String((item as any).unit ?? ''),
      defaultIcon: (item as any).iconName,
    })
  }

  points.push(
    {
      id: String(HOMEPAGE_POINT_IDS.TOPOLOGY_PV_FIRST),
      module: 'Topology',
      context: 'PV',
      defaultLabel: 'P',
      defaultUnit: 'kw',
    },
    {
      id: String(HOMEPAGE_POINT_IDS.TOPOLOGY_LOAD_FIRST),
      module: 'Topology',
      context: 'Load',
      defaultLabel: 'P',
      defaultUnit: 'kw',
    },
    {
      id: String(HOMEPAGE_POINT_IDS.TOPOLOGY_DIESEL_FIRST),
      module: 'Topology',
      context: 'Diesel',
      defaultLabel: 'P',
      defaultUnit: 'kw',
    },
    {
      id: String(HOMEPAGE_POINT_IDS.TOPOLOGY_DIESEL_SECOND),
      module: 'Topology',
      context: 'Diesel',
      defaultLabel: 'Oil',
      defaultUnit: '%',
    },
    {
      id: String(HOMEPAGE_POINT_IDS.TOPOLOGY_ESS_FIRST),
      module: 'Topology',
      context: 'ESS',
      defaultLabel: 'P',
      defaultUnit: 'kw',
    },
    {
      id: String(HOMEPAGE_POINT_IDS.TOPOLOGY_ESS_SECOND),
      module: 'Topology',
      context: 'ESS',
      defaultLabel: 'SOC',
      defaultUnit: '%',
    },
  )

  emit('pointsReady', points)
}

const tuopuData = computed(() => ({
  pv: {
    P: {
      id: HOMEPAGE_POINT_IDS.TOPOLOGY_PV_FIRST,
      name: 'P',
      value: '-',
      unit: 'kW',
    },
  },
  ess: {
    p: {
      id: HOMEPAGE_POINT_IDS.TOPOLOGY_ESS_FIRST,
      name: 'P',
      value: '-',
      unit: 'kW',
    },
    soc: {
      id: HOMEPAGE_POINT_IDS.TOPOLOGY_ESS_SECOND,
      name: 'SOC',
      value: '-',
      unit: '%',
    },
  },
  load: {
    P: {
      id: HOMEPAGE_POINT_IDS.TOPOLOGY_LOAD_FIRST,
      name: 'P',
      value: '-',
      unit: 'kW',
    },
  },
  diesel: {
    p: {
      id: HOMEPAGE_POINT_IDS.TOPOLOGY_DIESEL_FIRST,
      name: 'P',
      value: '-',
      unit: 'kW',
    },
    oil: {
      id: HOMEPAGE_POINT_IDS.TOPOLOGY_DIESEL_SECOND,
      name: 'Oil',
      value: '-',
      unit: '%',
    },
  },
}))
type DeviceStatus = 'connected' | 'partial' | 'disconnected'
const deviceHealthGroups: Array<{
  label: string
  icon: string
  states: DeviceStatus[]
  connected: number
  total: number
}> = [
  { label: 'Inverter', icon: deviceHybridInverter, states: ['connected'], connected: 1, total: 1 },
  { label: 'ESS', icon: deviceBattery, states: ['connected', 'connected'], connected: 2, total: 2 },
  { label: 'Generator', icon: deviceDiesel, states: ['connected'], connected: 1, total: 1 },
  { label: 'Meter', icon: deviceMeter, states: ['connected'], connected: 1, total: 1 },
  { label: 'Load', icon: deviceLoad, states: ['connected'], connected: 1, total: 1 },
]
const deviceHealthTotal = deviceHealthGroups.reduce((total, group) => total + group.total, 0)
const energyDashboardList = reactive<(EnergyCard & { iconName: string; pointId: number })[]>([
  {
    title: 'PV Energy',
    icon: iconPvEnergy,
    iconName: 'icon-pv-energy',
    value: '-',
    unit: 'kWh',
    pointId: HOMEPAGE_POINT_IDS.ENERGY_FIRST,
  },
  {
    title: 'DG Energy',
    icon: iconDieselEnergy,
    iconName: 'icon-diesel-energy',
    value: '-',
    unit: 'kWh',
    pointId: HOMEPAGE_POINT_IDS.ENERGY_SECOND,
  },
  {
    title: 'Energy Used',
    icon: iconEnergyUsed,
    iconName: 'icon-energy-used',
    value: '-',
    unit: 'kWh',
    pointId: HOMEPAGE_POINT_IDS.ENERGY_THIRD,
  },
  {
    title: 'Saving Billing',
    icon: iconSavingBilling,
    iconName: 'icon-saving-billing',
    value: '-',
    unit: '$',
    pointId: HOMEPAGE_POINT_IDS.ENERGY_FOURTH,
  },
])
const stationInfoList = reactive<(EnergyCard & { iconName: string; pointId: number })[]>([
  {
    title: 'PV Power',
    icon: iconPvEnergy,
    iconName: 'icon-pv-energy',
    value: '-',
    unit: 'kW',
    pointId: HOMEPAGE_POINT_IDS.STATION_FIRST,
  },
  {
    title: 'Diesel generator power',
    icon: iconDieselEnergy,
    iconName: 'icon-diesel-energy',
    value: '-',
    unit: 'kW',
    pointId: HOMEPAGE_POINT_IDS.STATION_SECOND,
  },
  {
    title: 'ESS Power',
    icon: iconEssEnergy,
    iconName: 'icon-ess-energy',
    value: '-',
    unit: 'kWh',
    pointId: HOMEPAGE_POINT_IDS.STATION_THIRD,
  },
])

// Expose all configurable points (index starts from 1 in parent)
buildPointRecords()

// const alterInfoList = reactive([
//   {
//     id: 1,
//     deviceName: 'ESS',
//     alterLevel: 'Critical Alarm',
//     alterMsg: 'Battery Overvoltage Alarm',
//   },
//   {
//     id: 2,
//     deviceName: 'PV',
//     alterLevel: 'Warning Alarm',
//     alterMsg: 'Battery Overvoltage Alarm',
//   },
//   {
//     id: 3,
//     deviceName: 'Load',
//     alterLevel: 'Info Alarm',
//     alterMsg: 'Battery Overvoltage Alarm',
//   },
// ])

const exampleXAxisData = [
  '0:00',
  '2:00',
  '4:00',
  '6:00',
  '8:00',
  '10:00',
  '12:00',
  '14:00',
  '16:00',
  '18:00',
  '20:00',
  '22:00',
]

const lineChartSeries = [
  {
    name: 'PV',
    data: [10, 35, 20, 80, 60, 180, 120, 300, 180, 250, 90, 40],
    color: 'rgba(105, 203, 255, 1)',
  },
  {
    name: 'ESS',
    data: [500, 420, 480, 350, 370, 320, 400, 220, 300, 120, 200, 60],
    color: 'rgba(29, 134, 255, 1)',
  },
]

const exampleSeries = [
  {
    name: 'Diesel',
    data: [120, 135, 140, 160, 180, 200, 210, 190, 170, 160, 150, 140],
    color: 'rgb(3, 93, 239)',
  },
  {
    name: 'ESS',
    data: [80, 90, 100, 110, 120, 130, 140, 135, 130, 125, 120, 115],
    color: 'rgb(29, 134, 255)',
  },
  {
    name: 'PV',
    data: [0, 10, 30, 60, 100, 130, 150, 140, 120, 80, 30, 5],
    color: 'rgb(105, 203, 255)',
  },
]

const xAxiosOption = {
  xAxiosData: exampleXAxisData,
}

const yAxiosOption = {
  yUnit: 'kWh',
}

const lineChartYAxiosOption = {
  yUnit: 'kW',
}

</script>

<style scoped lang="scss">
.home-chart-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: var(--vt-text-secondary);
  font-size: 0.14rem;
}

.home {
  position: relative;
  width: 100%;
  height: 100%;
  /* Keep the highlighted homepage panels in the same state as VoltageEMS. */
  --vt-bg-module: linear-gradient(90deg, rgba(0, 53, 162, 0.15), rgba(4, 20, 42, 0));
  --vt-border-module: linear-gradient(90deg, rgba(199, 199, 199, 0.4), rgba(0, 53, 162, 0.58));
  --vt-shadow-module: inset 0 0 16px rgba(255, 255, 255, 0.25);
  --vt-bg-topology-card: rgba(199, 199, 199, 0.15);
  display: flex;
  justify-content: space-between;
  z-index: 2;

  .home-left {
    position: relative;
    z-index: 2;
    flex: 1 1 0;
    height: 100%;
    min-width: 0;
    min-height: 0;
    margin-right: 0.2rem;
    display: flex;
    flex-direction: column;
    justify-content: space-between;

    .home-left-top {
      width: 100%;
      height: 0.8rem;
      padding-top: 0.2rem;
      display: grid;
      grid-template-columns: repeat(3, 27%) minmax(0, 1fr);
      z-index: 1;

      .home-left-top-item {
        height: 0.7rem;
      }
    }

    .home-left-middle {
      width: 100%;
      height: calc(69% - 1.2rem);
      flex: 1;
      min-height: 0;

      img {
        width: 100%;
        height: 100%;
        object-fit: contain;
      }
    }

    .home-left-bottom {
      width: 100%;
      height: 30.89%;
      display: flex;
      justify-content: space-between;

      .home-left-EnergyChart,
      .home-left-LineChart {
        width: calc((100% - 0.2rem) / 2);
        height: 100%;
      }
    }
  }

  .home-right {
    position: relative;
    z-index: 2;
    width: 3.6rem;
    flex: none;
    height: 100%;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 0.2rem;

    .home-station {
      width: 100%;
      height: 36.75%;
      min-height: 0;
      overflow: hidden;

      .home-stationList {
        height: 100%;
        min-height: 0;
        padding-top: 0.08rem;
        display: flex;
        flex-direction: column;
        overflow: hidden;

        .home-stationItem {
          height: auto;
          min-height: 0;
          flex: 1 1 0;
          overflow: hidden;
          padding-top: 0.12rem;
          padding-bottom: 0.13rem;
          border-bottom: 0.01rem dashed var(--vt-border-color-dashed);

          &:last-child {
            border-bottom: none;
            margin-bottom: 0;
          }
        }
      }
    }

    .home-device {
      width: 100%;
      height: 28.27%;
      min-height: 0;
      overflow: hidden;
    }

    .home-alarms {
      height: 30.89%;
      width: 100%;
      min-height: 0;
      overflow: hidden;

      .home-alarmsList {
        height: 100%;
        overflow-y: auto;
        scrollbar-width: thin;
        scrollbar-color: rgba(255, 255, 255, 0.28) transparent;

        &::-webkit-scrollbar {
          width: 0.02rem;
          height: 0.02rem;
        }

        &::-webkit-scrollbar-track {
          background: transparent;
        }

        &::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.28);
          border-radius: 999px;
        }
      }

      .home-alarmsEmpty {
        min-height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        color: var(--vt-text-secondary);
        font-size: var(--vt-font-size-base);
      }
    }
  }
}

.configurable-card {
  height: 100%;
}

.home--editing {
  .edit-ring {
    cursor: pointer;
    position: relative;
    background-color: color-mix(in srgb, var(--vt-brand-sky-bright) 50%, transparent);
    transition: background-color var(--vt-transition-fast);
  }

  .edit-ring::after {
    content: '';
    position: absolute;
    top: 18%;
    bottom: 18%;
    right: 0.06rem;
    width: 0.08rem;
    border-radius: var(--vt-radius-round);
    background: var(--vt-brand-sky-bright);
    box-shadow: 0 0 0.1rem color-mix(in srgb, var(--vt-brand-sky-bright) 75%, transparent);
    pointer-events: none;
  }

  .edit-ring:hover {
    background-color: color-mix(in srgb, var(--vt-brand-sky-bright) 65%, transparent);
  }
}

.home-device-health {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding-top: 0.12rem;

  &__total {
    white-space: nowrap;
    color: var(--vt-text-secondary);
    font-size: var(--vt-font-size-xs);
  }

  &__groups {
    flex: 1;
    min-height: 0;
    margin: 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  &__group {
    flex: 1 1 0;
    min-height: 0.34rem;
    overflow: hidden;
    display: flex;
    align-items: center;
    gap: 0.1rem;
    padding: 0 0.06rem;
    border-bottom: 1px solid var(--vt-border-color-soft);

    &:last-child {
      border-bottom: none;
    }
  }

  &__glyph {
    width: 0.26rem;
    height: 0.26rem;
    padding: 0.03rem;
    flex: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: var(--vt-icon-frame-bg);
    border-radius: var(--vt-icon-frame-radius);

    img {
      width: 100%;
      height: 100%;
      object-fit: contain;
    }
  }

  &__label {
    width: 0.72rem;
    flex: none;
    color: var(--vt-text-primary);
    font-size: var(--vt-font-size-base);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__dots {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 0.06rem;
    overflow: hidden;
  }

  &__dot {
    width: 0.1rem;
    height: 0.1rem;
    flex: none;
    border-radius: 50%;

    &.is-connected {
      background: var(--vt-color-success);
    }

    &.is-partial {
      background: var(--vt-color-warning);
    }

    &.is-disconnected {
      background: var(--vt-color-danger);
    }
  }

  &__count {
    flex: none;
    color: var(--vt-text-secondary);
    font-size: var(--vt-font-size-xs);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;

    strong {
      color: var(--vt-text-primary);
      font-weight: var(--vt-font-weight-semibold);
    }
  }
}
</style>
