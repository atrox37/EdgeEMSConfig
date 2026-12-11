<template>
  <div class="loading-bg" :class="{ 'loading-bg--standalone': !hasSlot }">
    <!-- slot 常驻：加载期间不能卸载子树，否则编辑态/滚动位置/筛选条件会全部丢失 -->
    <slot />
    <Transition name="loading-bg-fade">
      <div v-if="loading" class="loading-bg__mask">
        <span class="loading-bg__spinner" />
        <span v-if="text" class="loading-bg__text">{{ text }}</span>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { computed, useSlots } from 'vue'

withDefaults(
  defineProps<{
    loading?: boolean
    text?: string
  }>(),
  {
    loading: false,
    text: 'Loading......',
  },
)

const slots = useSlots()
/** 无 slot 时作为纯遮罩层使用（如 Canvas 覆盖），需要绝对定位铺满父容器 */
const hasSlot = computed(() => Boolean(slots.default))
</script>

<style scoped lang="scss">
.loading-bg {
  position: relative;
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
}

/* 纯遮罩用法：铺满父容器，非加载态不拦截交互 */
.loading-bg--standalone {
  position: absolute;
  inset: 0;
  flex: none;
  height: auto;
  pointer-events: none;
}

.loading-bg__mask {
  position: absolute;
  inset: 0;
  z-index: 40;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  background: var(--vt-bg-page);
  color: var(--vt-accent-text);
  font-size: 13px;
  letter-spacing: 0.02em;
  pointer-events: all;
}

.loading-bg__spinner {
  width: 24px;
  height: 24px;
  border: 3px solid var(--vt-border-color-strong);
  border-top-color: var(--vt-accent-text);
  border-radius: 50%;
  animation: loading-bg-spin 0.8s linear infinite;
}

.loading-bg__text {
  white-space: nowrap;
}

.loading-bg-fade-enter-active,
.loading-bg-fade-leave-active {
  transition: opacity 0.15s ease;
}

.loading-bg-fade-enter-from,
.loading-bg-fade-leave-to {
  opacity: 0;
}

@keyframes loading-bg-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
