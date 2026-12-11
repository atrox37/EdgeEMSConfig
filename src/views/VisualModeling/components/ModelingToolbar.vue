<template>
  <div class="modeling-editor__header">
    <EditorToolbar
      :is-view-mode="isViewMode"
      :is-fullscreen="isFullscreen"
      :export-loading="exportLoading"
      export-mode="dropdown"
      @toggle-fullscreen="$emit('toggle-fullscreen')"
      @export="(command) => $emit('export', command ?? 'json')"
      @enter-edit="$emit('enter-edit')"
      @auto-layout="$emit('auto-layout')"
      @import="$emit('import')"
      @exit-edit="$emit('exit-edit')"
    />
  </div>
</template>

<script setup lang="ts">
import EditorToolbar from '@/components/common/EditorToolbar.vue'

defineProps<{
  isViewMode: boolean
  isFullscreen: boolean
  exportLoading: boolean
}>()

defineEmits<{
  'toggle-fullscreen': []
  export: [command: string]
  'enter-edit': []
  'auto-layout': []
  import: []
  'exit-edit': []
}>()
</script>

<style scoped lang="scss">
.modeling-editor__header {
  flex-shrink: 0;
  padding: 8px 20px;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  border-bottom: 1px solid $border-color-gray-light;
}
</style>
