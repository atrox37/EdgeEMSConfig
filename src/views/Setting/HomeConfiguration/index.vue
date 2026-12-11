<template>
  <div class="home-configuration">
    <div v-permission="'engineer'" class="home-configuration__actions">
      <div class="home-configuration__actions-left">
        <span class="home-configuration__hint-mark" aria-hidden="true" />
        <span class="home-configuration__hint">Click highlighted items to configure</span>
      </div>
      <div class="home-configuration__actions-right">
        <el-button type="primary" plain :loading="resetLoading" @click="handleRestore">
          Restore Default
        </el-button>
      </div>
    </div>

    <div class="home-configuration__content">
      <div class="home-configuration__preview">
        <div ref="previewContainerRef" class="home-configuration__scale-viewport">
          <div
            class="home-configuration__canvas"
            :style="{
              width: `${DESIGN_WIDTH_PX}px`,
              height: `${DESIGN_HEIGHT_PX}px`,
              transform: `translate(-50%, -50%) scale(${fitScale})`,
            }"
          >
            <HomeView
              :isEditing="isEditing"
              :pointConfigs="pointConfigs"
              @pointsReady="handlePointsReady"
              @cardClick="handleCardClick"
            />
          </div>
        </div>
      </div>
    </div>

    <PointConfigDialog
      v-model="isPointDialogVisible"
      :card="activePointDialogCard"
      @updateBasic="handleUpdatePointBasic"
      @save="handleSavePointConfig"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import HomeView from './HomeView/index.vue'
import PointConfigDialog from './components/PointConfigDialog.vue'
import type { PointConfigPayload } from './components/PointConfigDialog.vue'
import {
  getHomepagePoints,
  resetHomepageConfig,
  updateHomepagePoint,
} from '@/api/homeConfiguration'
import type { HomepagePointItem } from '@/types/homeConfiguration'
import { getTopologyPointDisplay, isTopologyHomepagePointId } from '@/types/homeConfiguration'
import { ElMessage } from 'element-plus'

const DESIGN_WIDTH_PX = 1700
const DESIGN_HEIGHT_PX = 995
const previewContainerRef = ref<HTMLElement | null>(null)
const containerWidthPx = ref(0)
const containerHeightPx = ref(0)
let resizeObserver: ResizeObserver | null = null

const fitScale = computed(() => {
  const w = containerWidthPx.value
  const h = containerHeightPx.value
  if (w <= 0 || h <= 0) return 1
  return Math.min(w / DESIGN_WIDTH_PX, h / DESIGN_HEIGHT_PX)
})

const isEditing = ref(true)
const isPointDialogVisible = ref(false)

interface PointRecord {
  id: string
  module: string
  context?: string
  defaultLabel: string
  defaultUnit: string
  defaultIcon?: string
}

interface PointConfig {
  label: string
  unit: string
  icon?: string
  description?: string
  formula?: string
}

const pointRecords = ref<PointRecord[]>([])
const pointConfigs = reactive<Record<string, PointConfig>>({})
const activePointId = ref<string | null>(null)
const homepagePointsLoading = ref(false)
const resetLoading = ref(false)

function applyTopologyFixedDisplay(pointId: number, config: PointConfig): PointConfig {
  const fixed = getTopologyPointDisplay(pointId)
  if (!fixed) return config
  return { ...config, label: fixed.label, unit: fixed.unit }
}

/** 从 API 响应合并点位配置到 pointConfigs（使用固定 ID 1–19） */
function mergeHomepagePointsFromApi(items: HomepagePointItem[]) {
  for (const it of items) {
    const id = String(it.id)
    const pointId = Number(it.id)
    pointConfigs[id] = applyTopologyFixedDisplay(pointId, {
      ...(pointConfigs[id] || {}),
      label: it.name ?? '',
      unit: it.unit ?? '',
      ...(it.imgurl && { icon: it.imgurl }),
      ...(it.formula && { formula: it.formula }),
      ...(it.description && { description: it.description }),
    })
  }
}

function resetPointConfigsToDefaults() {
  Object.keys(pointConfigs).forEach((key) => {
    delete pointConfigs[key]
  })
  for (const p of pointRecords.value) {
    const pointId = Number(p.id)
    pointConfigs[p.id] = applyTopologyFixedDisplay(pointId, {
      label: p.defaultLabel,
      unit: p.defaultUnit,
      ...(p.defaultIcon && { icon: p.defaultIcon }),
    })
  }
}

async function fetchHomepagePoints() {
  homepagePointsLoading.value = true
  try {
    resetPointConfigsToDefaults()
    const res = await getHomepagePoints(100)
    if (res?.success && res?.data?.items?.length) {
      mergeHomepagePointsFromApi(res.data.items)
    }
  } catch (e) {
    console.warn('[HomeConfiguration] 获取首页配置点位失败:', e)
  } finally {
    homepagePointsLoading.value = false
  }
}

const handleRestore = async () => {
  resetLoading.value = true
  try {
    const resetRes = await resetHomepageConfig()
    if (!resetRes?.success) return
    await fetchHomepagePoints()
    ElMessage.success('Homepage configuration cleared')
  } catch (e) {
    console.warn('[HomeConfiguration] 清空首页配置失败:', e)
  } finally {
    resetLoading.value = false
  }
}

const handleCardClick = (payload: { id: string; title: string }) => {
  activePointId.value = payload.id
  isPointDialogVisible.value = true
}

const handleSavePointConfig = async (payload: PointConfigPayload) => {
  const pointId = Number(payload.cardId)
  if (!Number.isFinite(pointId) || pointId < 1) return
  const fixedDisplay = getTopologyPointDisplay(pointId)
  const name = fixedDisplay?.label ?? payload.name
  const unit = fixedDisplay?.unit ?? payload.unit
  try {
    await updateHomepagePoint(pointId, {
      name,
      formula: payload.formula ?? '',
      unit,
      imgurl: payload.icon ?? '',
      description: payload.description ?? '',
    })
    pointConfigs[payload.cardId] = applyTopologyFixedDisplay(pointId, {
      ...(pointConfigs[payload.cardId] || {}),
      label: name,
      unit,
      icon: payload.icon,
      formula: payload.formula,
      description: payload.description,
    })
  } catch (e) {
    console.warn('[HomeConfiguration] 保存点位配置失败:', e)
  }
}

const handleUpdatePointBasic = (payload: {
  id: string
  label: string
  unit: string
  icon?: string
}) => {
  const pointId = Number(payload.id)
  if (isTopologyHomepagePointId(pointId)) return
  pointConfigs[payload.id] = {
    ...(pointConfigs[payload.id] || {}),
    label: payload.label,
    unit: payload.unit,
    ...(payload.icon !== undefined && { icon: payload.icon }),
  }
}

const handlePointsReady = (points: PointRecord[]) => {
  pointRecords.value = points
  for (const p of points) {
    if (!pointConfigs[p.id]) {
      pointConfigs[p.id] = {
        label: p.defaultLabel,
        unit: p.defaultUnit,
        ...(p.defaultIcon && { icon: p.defaultIcon }),
      }
    }
  }
}

const activePointDialogCard = computed(() => {
  const id = activePointId.value
  if (!id) return null
  const record = pointRecords.value.find((x) => x.id === id)
  const cfg = pointConfigs[id]
  return {
    id,
    module: record?.module || 'Point Configuration',
    context: record?.context,
    label: cfg?.label ?? record?.defaultLabel ?? id,
    unit: cfg?.unit ?? record?.defaultUnit ?? '',
    icon: cfg?.icon ?? record?.defaultIcon ?? '',
    formula: cfg?.formula,
    description: cfg?.description,
  }
})

onMounted(() => {
  fetchHomepagePoints()
  const el = previewContainerRef.value
  if (!el) return
  const updateSize = () => {
    containerWidthPx.value = el.clientWidth
    containerHeightPx.value = el.clientHeight
  }
  updateSize()
  resizeObserver = new ResizeObserver(updateSize)
  resizeObserver.observe(el)
})

onBeforeUnmount(() => {
  if (resizeObserver && previewContainerRef.value) {
    resizeObserver.unobserve(previewContainerRef.value)
  }
  resizeObserver = null
})
</script>

<style lang="scss" scoped>
.home-configuration {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.home-configuration__actions {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  padding: 8px 20px;
}

.home-configuration__actions-left,
.home-configuration__actions-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.home-configuration__hint {
  color: var(--vt-brand-sky-bright);
  font-size: var(--vt-font-size-sm);
  font-weight: var(--vt-font-weight-semibold);
}

.home-configuration__hint-mark {
  width: 0.08rem;
  height: 0.08rem;
  flex: none;
  border-radius: 50%;
  background: var(--vt-brand-sky-bright);
  box-shadow: 0 0 0.06rem color-mix(in srgb, var(--vt-brand-sky-bright) 55%, transparent);
}

.home-configuration__content {
  flex: 1;
  min-height: 0;
  box-sizing: border-box;
  border: var(--vt-border-width-base) solid var(--vt-border-color-strong);
  border-radius: 0;
  background: var(--vt-bg-home) center / 100% 100% no-repeat;
  padding: 0.12rem;
  overflow: hidden;
}

.home-configuration__preview {
  width: 100%;
  height: 100%;
  min-height: 0;
  position: relative;
}

.home-configuration__scale-viewport {
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
}

.home-configuration__canvas {
  position: absolute;
  left: 50%;
  top: 50%;
  transform-origin: 50% 50%;
  will-change: transform;
}

.home-configuration__canvas :deep(.home) {
  width: 100%;
  height: 100%;
}
</style>
