<template>
  <div class="voltage-class start-node">
    <!-- 卡片内容 -->
    <div class="start-node__content">
      <div class="start-node__icon">
        <AppIcon name="i-tabler-caret-right-filled" className="start-node__glyph" />
      </div>
      <div class="start-node__info">
        <div class="start-node__name">START</div>
        <div class="start-node__description">Rule chain entry point</div>
      </div>
    </div>

    <!-- 右侧连接点（只能发起连接） -->
    <Handle
      type="source"
      :position="Position.Right"
      id="right"
      class="start-node__handle start-node__handle--right"
    />
  </div>
</template>

<script setup lang="ts">
import { Handle, Position } from '@vue-flow/core'
import AppIcon from '@/components/AppIcon.vue'

defineProps<{
  data: any
}>()
</script>

<style lang="scss" scoped>
.start-node {
  --rule-node-accent: var(--vt-color-warning);
  display: flex;
  align-items: center;
  padding: 12px;
  background-color: color-mix(in srgb, var(--vt-bg-page) 92%, var(--rule-node-accent));
  border-radius: 8px;
  cursor: grab;
  transition: all 0.2s ease;
  min-width: 200px;
  border: 1px solid var(--vt-border-color-strong);
  border-left: 3px solid var(--rule-node-accent);
  box-shadow: none;
  position: relative;
}

.start-node:hover {
  border-color: var(--rule-node-accent);
  box-shadow: none;
}

.start-node:active {
  cursor: grabbing;
}

.start-node__handle {
  width: 15px;
  height: 15px;
  box-sizing: border-box;
  background-color: var(--vt-bg-page);
  border: 1px solid var(--vt-topology-edge);
  border-radius: 50%;
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  z-index: 10;
  cursor: crosshair;
}

.start-node__handle--right {
  right: -7px;
}

.start-node__handle:hover {
  background-color: var(--rule-node-accent);
  transform: translateY(-50%) scale(1.2);
}

.start-node__handle.connecting {
  background-color: var(--rule-node-accent);
}

.start-node__content {
  display: flex;
  align-items: center;
  flex: 1;
  padding: 0 8px;
}

.start-node__icon {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: color-mix(in srgb, var(--rule-node-accent) 18%, var(--vt-bg-page));
  border-radius: 6px;
  margin-right: 12px;
}

.start-node__icon :deep(.start-node__glyph) {
  width: 20px;
  height: 20px;
  color: var(--rule-node-accent);
}

.start-node__info {
  flex: 1;
}

.start-node__name {
  font-weight: 600;
  color: var(--vt-text-primary);
  margin-bottom: 4px;
  font-size: 14px;
}

.start-node__description {
  font-size: 12px;
  color: var(--vt-text-secondary);
  line-height: 1.4;
}
</style>
