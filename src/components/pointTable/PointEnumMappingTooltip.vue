<script setup lang="ts">
import { Switch } from '@element-plus/icons-vue'
import type { PointEnumOption } from '@/types/deviceConfiguration'
import { isEnumOptionConfigured } from '@/utils/pointEnum'

defineProps<{ options?: PointEnumOption[] | null }>()
</script>

<template>
  <el-tooltip
    effect="light"
    popper-class="point-table__enum-popper"
    placement="top-start"
    :offset="10"
    :show-arrow="false"
    :trigger="['hover', 'focus']"
    :show-after="150"
  >
    <template #content>
      <div class="point-table__enum-tooltip">
        <div class="point-table__enum-tooltip-title">
          <Switch aria-hidden="true" />
          Enum Mapping
        </div>
        <div v-if="options?.length" class="point-table__enum-tooltip-body">
          <div class="point-table__enum-tooltip-head">
            <span>Option</span>
            <span>Device value</span>
          </div>
          <dl class="point-table__enum-tooltip-list">
            <div v-for="option in options" :key="option.key" class="point-table__enum-tooltip-row">
              <dt>
                <code class="point-table__enum-tooltip-key">{{ option.key }}</code>
                <span>{{ option.label }}</span>
              </dt>
              <dd v-if="isEnumOptionConfigured(option)">
                <code>{{ option.value }}</code>
              </dd>
              <dd v-else><span class="point-table__enum-warning">Not configured</span></dd>
            </div>
          </dl>
        </div>
        <div v-else class="point-table__enum-tooltip-body">No enum options defined</div>
      </div>
    </template>

    <button type="button" class="point-table__enum-trigger" aria-label="Show enum mapping">
      <Switch aria-hidden="true" />
    </button>
  </el-tooltip>
</template>

<style scoped lang="scss">
:global(.el-popper.is-light.point-table__enum-popper) {
  --el-tooltip-bg-color: var(--vt-bg-page);
  --el-tooltip-border-color: var(--vt-border-color-strong);
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--vt-border-color-strong);
  border-radius: 10px;
  background: var(--vt-bg-page);
  box-shadow: var(--vt-shadow-dialog);
}

.point-table__enum-trigger {
  display: inline-grid;
  flex: 0 0 auto;
  place-items: center;
  box-sizing: border-box;
  width: 20px;
  height: 20px;
  padding: 0;
  border: 1px solid var(--vt-topology-edge);
  border-radius: 6px;
  background: var(--vt-bg-elevated);
  color: var(--vt-accent-text);
  cursor: help;
  line-height: 1;
  transition:
    border-color var(--vt-transition-fast),
    background-color var(--vt-transition-fast),
    color var(--vt-transition-fast);

  &:hover,
  &:focus-visible {
    border-color: var(--vt-color-primary);
    background: color-mix(in srgb, var(--vt-color-primary) 18%, var(--vt-bg-page));
    color: var(--vt-text-primary);
  }

  &:focus-visible {
    outline: 2px solid var(--vt-color-secondary);
    outline-offset: 1px;
  }
}

.point-table__enum-trigger svg {
  flex-shrink: 0;
  width: 12px;
  height: 12px;
}

.point-table__enum-tooltip-title svg {
  flex-shrink: 0;
  width: 16px;
  height: 16px;
}

.point-table__enum-tooltip {
  width: min(288px, 70vw);
  color: var(--vt-text-primary);
  overflow-wrap: anywhere;
}

.point-table__enum-tooltip-title {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--vt-border-color-soft);
  background: var(--vt-bg-elevated);
  color: var(--vt-text-primary);
  font-size: 13px;
  font-weight: 600;

  svg {
    color: var(--vt-accent-text);
  }
}

.point-table__enum-tooltip-body {
  padding: 4px 12px 8px;
}

.point-table__enum-tooltip-head,
.point-table__enum-tooltip-row {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  align-items: start;
  gap: 12px;
  padding: 6px 0;
}

.point-table__enum-tooltip-head {
  color: var(--vt-text-regular);
}

.point-table__enum-tooltip-list {
  max-height: min(260px, 50vh);
  overflow: auto;
}

.point-table__enum-tooltip-row {
  border-top: 1px solid var(--vt-border-color);

  dt {
    display: flex;
    align-items: flex-start;
    gap: 6px;
  }
}

.point-table__enum-tooltip-key {
  flex-shrink: 0;
  min-width: 18px;
  max-width: 45%;
  padding: 0 4px;
  border-radius: 4px;
  background: var(--vt-bg-elevated);
  color: var(--vt-accent-text);
  text-align: center;
}
</style>
