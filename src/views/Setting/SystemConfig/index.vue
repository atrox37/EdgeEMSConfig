<template>
  <div class="system-config-shell">
    <el-tabs v-model="activeTab" class="system-config-shell__tabs" @tab-change="handleTabChange">
      <el-tab-pane name="network">
        <template #label>
          <span class="system-config-shell__tab-label">
            <AppIcon name="i-tabler-network" className="system-config-shell__tab-icon" />
            <span>Network</span>
          </span>
        </template>
      </el-tab-pane>
      <el-tab-pane name="storage">
        <template #label>
          <span class="system-config-shell__tab-label">
            <AppIcon name="i-tabler-database" className="system-config-shell__tab-icon" />
            <span>Storage</span>
          </span>
        </template>
      </el-tab-pane>
      <el-tab-pane name="mqtt">
        <template #label>
          <span class="system-config-shell__tab-label">
            <AppIcon name="i-tabler-cloud" className="system-config-shell__tab-icon" />
            <span>Cloud Link</span>
          </span>
        </template>
      </el-tab-pane>
      <el-tab-pane name="tools">
        <template #label>
          <span class="system-config-shell__tab-label">
            <AppIcon name="i-tabler-tool" className="system-config-shell__tab-icon" />
            <span>Config Files & Upgrade</span>
          </span>
        </template>
      </el-tab-pane>
    </el-tabs>

    <div class="system-config-shell__content" :class="{ 'is-tools': activeTab === 'tools' }">
      <router-view />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppIcon from '@/components/AppIcon.vue'

type SystemConfigTab = 'network' | 'storage' | 'mqtt' | 'tools'

const route = useRoute()
const router = useRouter()

const tabPathMap: Record<SystemConfigTab, string> = {
  network: '/systemConfig/network',
  storage: '/systemConfig/storage',
  mqtt: '/systemConfig/mqtt',
  tools: '/systemConfig/tools',
}

const isSystemConfigTab = (value: string): value is SystemConfigTab =>
  ['network', 'storage', 'mqtt', 'tools'].includes(value)

const activeTab = computed<SystemConfigTab>({
  get() {
    const maybeTab = String(route.path.split('/').pop() || '').toLowerCase()
    return isSystemConfigTab(maybeTab) ? maybeTab : 'network'
  },
  set(tab) {
    const targetPath = tabPathMap[tab]
    if (targetPath && route.path !== targetPath) {
      router.push(targetPath)
    }
  },
})

const handleTabChange = (name: string | number) => {
  const tabName = String(name).toLowerCase()
  if (!isSystemConfigTab(tabName)) return
  activeTab.value = tabName
}
</script>

<style scoped lang="scss">
.system-config-shell {
  position: relative;
  height: 100%;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.system-config-shell__tabs {
  flex-shrink: 0;
  padding: 8px 20px 0;
  margin-bottom: 16px;
}

.system-config-shell__content {
  flex: 1;
  min-height: 0;
  min-width: 0;
  width: 100%;
  padding: 0 20px 22px;
}

.system-config-shell__content.is-tools {
  width: 100%;
}

.system-config-shell__content.is-tools :deep(.system-tools) {
  width: 100%;
}

.system-config-shell .system-config-shell__tabs :deep(.el-tabs__header) {
  margin: 0;
  height: 40px;
  // min-height: 46px;
  box-sizing: border-box;
  // border: 1px solid var(--vt-border-color);
  border-radius: var(--vt-radius-sm);
  background: var(--vt-bg-elevated);
  box-shadow: 0 2px 6px rgba(53, 76, 123, 0.08);
  overflow: hidden;
}

.system-config-shell .system-config-shell__tabs :deep(.el-tabs__nav-wrap::after) {
  display: none;
}

.system-config-shell .system-config-shell__tabs :deep(.el-tabs__nav-wrap),
.system-config-shell .system-config-shell__tabs :deep(.el-tabs__nav-scroll) {
  height: 40px;
  overflow-x: auto !important;
  overflow-y: hidden !important;
  scrollbar-width: none;
}

.system-config-shell .system-config-shell__tabs :deep(.el-tabs__nav-wrap::-webkit-scrollbar),
.system-config-shell .system-config-shell__tabs :deep(.el-tabs__nav-scroll::-webkit-scrollbar) {
  display: none;
}

.system-config-shell .system-config-shell__tabs :deep(.el-tabs__nav) {
  border: none !important;
  display: flex;
  align-items: center;
  gap: var(--vt-space-3);
  height: 40px !important;
  line-height: 40px;
  min-width: max-content;
}

.system-config-shell .system-config-shell__tabs :deep(.el-tabs__item) {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  height: 36px !important;
  line-height: 1.2 !important;
  padding: 0 18px;
  margin: 0;
  border: 1px solid transparent;
  border-radius: var(--vt-radius-sm);
  color: var(--vt-text-primary) !important;
  background: transparent;
  font-weight: var(--vt-font-weight-medium);
  white-space: nowrap;
  transition:
    color var(--vt-transition-fast),
    background-color var(--vt-transition-fast),
    border-color var(--vt-transition-fast),
    box-shadow var(--vt-transition-fast);
}

.system-config-shell .system-config-shell__tabs :deep(.el-tabs__item:hover) {
  color: var(--vt-color-primary) !important;
  background: var(--vt-bg-page);
  border-color: var(--vt-border-color-soft);
}

.system-config-shell .system-config-shell__tabs :deep(.el-tabs__item:last-child) {
  margin-right: 0;
}

.system-config-shell .system-config-shell__tabs :deep(.el-tabs__item.is-active) {
  color: #fff !important;
  border-color: var(--vt-color-primary);
  background: var(--vt-color-primary);
  box-shadow: 0 3px 8px color-mix(in srgb, var(--vt-color-primary) 24%, transparent);
}

.system-config-shell .system-config-shell__tabs :deep(.el-tabs__item:focus-visible) {
  outline: 2px solid color-mix(in srgb, var(--vt-color-primary) 45%, transparent);
  outline-offset: -2px;
}

.system-config-shell__tab-label {
  display: inline-flex;
  align-items: center;
  line-height: 1.2;
  gap: 6px;
  white-space: nowrap;
}

.system-config-shell__tab-icon {
  display: block;
  flex: 0 0 auto;
  font-size: 16px;
  color: inherit;
}

.system-config-shell .system-config-shell__tabs :deep(.el-tabs__active-bar) {
  display: none;
}

.system-config-shell .system-config-shell__tabs :deep(.el-tabs__content) {
  display: none;
}
</style>
