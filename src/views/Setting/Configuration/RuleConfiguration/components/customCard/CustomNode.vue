<template>
  <div
    class="voltage-class custom-node"
    :class="[
      `custom-node--${data.type || 'default'}`,
      { 'custom-node--selected': selected && !isMonitorMode },
    ]"
    ref="nodeRef"
    :style="nodeStyle"
  >
    <FlowNodeActionToolbar
      v-if="selected && !isMonitorMode"
      @edit="handleEdit"
      @delete="handleDelete"
    />

    <Handle
      type="target"
      :position="Position.Left"
      id="left"
      class="custom-node__handle custom-node__handle--left"
      :style="{ top: '50%' }"
    />

    <div
      class="custom-node__content"
      :style="{
        marginRight: data.type === 'function-switch' && data.config.rule.length > 0 ? '26px' : '0',
      }"
    >
      <div class="custom-node__icon" :class="`icon--${data.type}`">
        <AppIcon
          name="i-tabler-git-fork"
          className="custom-node__icon-svg"
          v-if="data.type === 'function-switch'"
        />
        <AppIcon
          name="i-tabler-adjustments"
          className="custom-node__icon-svg"
          v-else-if="data.type === 'action-changeValue'"
        />
        <AppIcon
          name="i-tabler-chart-line"
          className="custom-node__icon-svg"
          v-else-if="data.type === 'action-periodDelta'"
        />
      </div>
      <div class="custom-node__info">
        <div class="custom-node__name">{{ data.label }}</div>
        <div v-if="data.description" class="custom-node__description">{{ data.description }}</div>
      </div>
    </div>

    <Handle
      v-if="data.type !== 'function-switch'"
      type="source"
      :position="Position.Right"
      id="right1"
      class="custom-node__handle custom-node__handle--right"
      :style="{ top: '50%' }"
    />

    <template v-if="data.type === 'function-switch'">
      <Handle
        v-for="(item, idx) in data.config.rule"
        :key="item.name"
        type="source"
        :position="Position.Right"
        :id="item.name"
        class="custom-node__handle custom-node__handle--right"
        :style="{
          top: `calc(${((Number(idx) + 1) / (data.config.rule.length + 1)) * 100}% - 6px)`,
        }"
      >
        <div class="custom-node__handle__text">{{ item.name }}</div>
      </Handle>
    </template>
  </div>
</template>

<script setup lang="ts">
import { Handle, Position } from '@vue-flow/core'
import { computed, inject, nextTick, ref, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import FlowNodeActionToolbar from '@/components/common/FlowNodeActionToolbar.vue'
import { RULE_CHAIN_EDITOR_KEY } from '../../ruleChainEditorContext'

const props = defineProps<{
  id: string
  data: any
  selected?: boolean
  isMonitorMode?: boolean
}>()

const editorCtx = inject(RULE_CHAIN_EDITOR_KEY, null)

const nodeRef = ref<HTMLElement | null>(null)
const baseHeight = ref<number>(0)

const handlesCount = computed(() => {
  const rules = props.data?.config?.rule
  return Array.isArray(rules) ? rules.length : 0
})

const nodeStyle = computed(() => {
  if (!baseHeight.value) return {}
  const minGapRem = 0.2
  const requiredMinHeight = Math.max(baseHeight.value, (handlesCount.value + 1) * minGapRem * 100)
  return { minHeight: requiredMinHeight + 'px' }
})

function measureBaseHeight() {
  nextTick(() => {
    const h = nodeRef.value?.offsetHeight || nodeRef.value?.clientHeight || 0
    if (!baseHeight.value) baseHeight.value = h || 80
  })
}

function handleEdit() {
  editorCtx?.editNode(props.id)
}

function handleDelete() {
  editorCtx?.deleteNode(props.id)
}

watch(
  () => props.data?.config?.rule?.length,
  () => {
    measureBaseHeight()
  },
)
</script>

<style lang="scss" scoped>
.custom-node {
  --rule-node-accent: var(--vt-color-primary);
  display: flex;
  align-items: center;
  padding: 12px;
  background-color: color-mix(in srgb, var(--vt-bg-page) 92%, var(--rule-node-accent));
  border-radius: 8px;
  cursor: grab;
  transition: all 0.2s ease;
  width: 250px;
  border: 1px solid var(--vt-border-color-strong);
  border-left: 3px solid var(--rule-node-accent);
  box-shadow: none;
  position: relative;
}

.custom-node:hover {
  border-color: var(--rule-node-accent);
}

.custom-node--selected {
  border-color: var(--rule-node-accent);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--rule-node-accent) 28%, transparent);
}

.custom-node:active {
  cursor: grabbing;
}

.custom-node.custom-node--function-switch {
  --rule-node-accent: var(--vt-color-success);
}

.custom-node.custom-node--action-changeValue {
  --rule-node-accent: var(--vt-color-primary);
}

.custom-node.custom-node--action-periodDelta {
  --rule-node-accent: var(--vt-color-chart-pv);
}

.custom-node__icon.icon--function-switch {
  background-color: color-mix(in srgb, var(--vt-color-success) 18%, var(--vt-bg-page));
}

.custom-node__icon.icon--action-changeValue {
  background-color: color-mix(in srgb, var(--vt-color-primary) 18%, var(--vt-bg-page));
}

.custom-node__icon.icon--action-periodDelta {
  background-color: color-mix(in srgb, var(--vt-color-chart-pv) 18%, var(--vt-bg-page));
}

.custom-node__handle {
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

.custom-node__handle--left {
  left: -7px;
}

.custom-node__handle--right {
  right: -7px;
}

.custom-node__handle__text {
  font-size: 10px;
  color: var(--rule-node-accent);
  position: absolute;
  top: 50%;
  right: 16px;
  text-align: right;
  transform: translateY(-50%);
}

.custom-node__handle:hover {
  background-color: var(--rule-node-accent);
  transform: translateY(-50%) scale(1.2);
}

.custom-node__handle.connecting {
  background-color: var(--rule-node-accent);
}

.custom-node__content {
  display: flex;
  align-items: center;
  width: 100%;
  padding: 0 8px;
}

.custom-node__icon {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: color-mix(in srgb, var(--rule-node-accent) 18%, var(--vt-bg-page));
  border-radius: 6px;
  margin-right: 12px;
}

.custom-node__icon :deep(svg) {
  width: 20px;
  height: 20px;
  color: var(--rule-node-accent) !important;
}

.custom-node__icon-svg,
.custom-node__icon img {
  width: 20px;
  height: 20px;
}

.custom-node__info {
  flex: 1;
}

.custom-node__name {
  font-weight: 600;
  color: var(--vt-text-primary);
  margin-bottom: 4px;
  font-size: 14px;
  word-break: break-word;
  overflow-wrap: break-word;
}

.custom-node__description {
  font-size: 12px;
  color: var(--vt-text-secondary);
  line-height: 1.4;
  word-break: break-word;
  overflow-wrap: break-word;
}
</style>
