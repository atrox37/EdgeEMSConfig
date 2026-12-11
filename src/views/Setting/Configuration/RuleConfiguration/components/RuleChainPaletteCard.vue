<template>
  <el-popover
    v-model:visible="tooltipVisible"
    :width="320"
    trigger="hover"
    placement="right-start"
    :show-after="700"
    :hide-after="100"
    :disabled="tooltipSuppressed"
    popper-class="rule-chain-palette-tooltip"
  >
    <template #reference>
      <div
        class="rule-palette-card"
        :class="`rule-palette-card--${card.type}`"
        draggable="true"
        @mousedown="tooltipVisible = false"
        @dragstart="handleDragStart"
        @dragend="releaseTooltipSuppression"
      >
        <div class="rule-palette-card__content">
          <div class="rule-palette-card__icon" :class="`rule-palette-card__icon--${card.type}`">
            <AppIcon
              :name="String(card.icon || 'i-tabler-shape')"
              className="rule-palette-card__icon-svg"
            />
          </div>

          <div class="rule-palette-card__info">
            <div class="rule-palette-card__name">{{ card.name }}</div>
          </div>
        </div>
      </div>
    </template>

    <div class="rule-chain-palette-tooltip__content">
      <div class="rule-chain-palette-tooltip__title">{{ card.name }}</div>

      <div class="rule-chain-palette-tooltip__subtitle">Function description:</div>

      <div class="rule-chain-palette-tooltip__body">{{ card.description }}</div>

      <div v-if="card.detail" class="rule-chain-palette-tooltip__hint">
        <AppIcon name="i-tabler-info-circle" class="rule-chain-palette-tooltip__hint-icon" />

        <span>{{ card.detail }}</span>
      </div>
    </div>
  </el-popover>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'

import AppIcon from '@/components/AppIcon.vue'

import type { RuleCardPaletteItem } from '@/constants/ruleCardPalette'

const TOOLTIP_SUPPRESS_MS = 400

defineProps<{
  card: RuleCardPaletteItem
}>()

const emit = defineEmits<{
  dragstart: [event: DragEvent]
}>()

const tooltipVisible = ref(false)

const tooltipSuppressed = ref(false)

let suppressTimer: number | undefined

function clearSuppressTimer() {
  if (suppressTimer) {
    window.clearTimeout(suppressTimer)

    suppressTimer = undefined
  }
}

function suppressTooltip() {
  tooltipVisible.value = false

  tooltipSuppressed.value = true

  clearSuppressTimer()
}

function releaseTooltipSuppression() {
  clearSuppressTimer()

  suppressTimer = window.setTimeout(() => {
    tooltipSuppressed.value = false

    suppressTimer = undefined
  }, TOOLTIP_SUPPRESS_MS)
}

function handleDragStart(event: DragEvent) {
  suppressTooltip()

  emit('dragstart', event)
}

onBeforeUnmount(clearSuppressTimer)
</script>

<style lang="scss" scoped>
.rule-palette-card {
  --rule-node-accent: var(--vt-color-primary);
  width: 100%;

  box-sizing: border-box;

  display: flex;

  align-items: center;

  padding: 12px;

  background-color: color-mix(in srgb, var(--vt-bg-page) 92%, var(--rule-node-accent));

  border-radius: 8px;

  border: 1px solid var(--vt-border-color-strong);
  border-left: 3px solid var(--rule-node-accent);

  cursor: grab;

  transition: all 0.2s ease;

  &:hover {
    border-color: var(--rule-node-accent);
  }

  &:active {
    cursor: grabbing;

    box-shadow: 0 6px 12px rgba(0, 0, 0, 0.1);
  }
}

.rule-palette-card--function-switch {
  --rule-node-accent: var(--vt-color-success);
}

.rule-palette-card--action-changeValue {
  --rule-node-accent: var(--vt-color-primary);
}

.rule-palette-card--action-periodDelta {
  --rule-node-accent: var(--vt-color-chart-pv);
}

.rule-palette-card__content {
  display: flex;

  align-items: center;

  width: 100%;

  padding: 0 8px;

  min-width: 0;
}

.rule-palette-card__icon {
  flex-shrink: 0;

  width: 36px;

  height: 36px;

  display: flex;

  align-items: center;

  justify-content: center;

  border-radius: 6px;

  margin-right: 12px;

  :deep(svg) {
    width: 20px;

    height: 20px;

    color: var(--rule-node-accent) !important;
  }
}

.rule-palette-card__icon--function-switch {
  background-color: color-mix(in srgb, var(--vt-color-success) 18%, var(--vt-bg-page));
}

.rule-palette-card__icon--action-changeValue {
  background-color: color-mix(in srgb, var(--vt-color-primary) 18%, var(--vt-bg-page));
}

.rule-palette-card__icon--action-periodDelta {
  background-color: color-mix(in srgb, var(--vt-color-chart-pv) 18%, var(--vt-bg-page));
}

.rule-palette-card__info {
  flex: 1;

  min-width: 0;
}

.rule-palette-card__name {
  font-weight: 600;

  font-size: 14px;

  line-height: 1.3;

  color: var(--vt-text-primary);

  word-break: break-word;

  overflow-wrap: break-word;
}
</style>

<style lang="scss">
.rule-chain-palette-tooltip.el-popover.el-popper {
  --el-popover-bg-color: var(--vt-bg-page);
  --el-popover-border-color: var(--vt-border-color-strong);
  padding: 16px 18px;

  border: 1px solid var(--vt-border-color-strong);

  border-radius: 10px;

  background-color: var(--vt-bg-page);

  box-shadow: var(--vt-shadow-dialog);
}

.rule-chain-palette-tooltip__content {
  display: flex;

  flex-direction: column;

  gap: 12px;
}

.rule-chain-palette-tooltip__title {
  font-size: 18px;

  font-weight: 700;

  color: var(--vt-text-primary);

  line-height: 1.3;
}

.rule-chain-palette-tooltip__subtitle {
  margin-top: -4px;

  font-size: 13px;

  font-weight: 600;

  color: var(--vt-text-secondary);
}

.rule-chain-palette-tooltip__body {
  font-size: 14px;

  color: var(--vt-text-regular);

  line-height: 1.5;
}

.rule-chain-palette-tooltip__hint {
  display: flex;

  align-items: flex-start;

  gap: 8px;

  padding: 10px 12px;

  border-radius: 8px;

  background: color-mix(in srgb, var(--vt-color-primary) 12%, var(--vt-bg-page));

  color: var(--vt-accent-text);

  font-size: 13px;

  line-height: 1.5;
}

.rule-chain-palette-tooltip__hint-icon {
  flex-shrink: 0;

  margin-top: 2px;

  font-size: 16px;

  color: var(--vt-accent-text);
}
</style>
