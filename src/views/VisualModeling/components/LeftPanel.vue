<template>
  <div class="voltage-class left-panel-shell">
    <aside class="left-panel">
      <div class="left-panel__title">Device Node Library</div>
      <div class="left-panel__categories">
        <div class="left-panel__categories-longkuo">
          <el-collapse v-model="activeGroups" expand-icon-position="left" class="left-panel__collapse">
            <el-collapse-item v-for="group in panelGroups" :key="group.key" :name="group.key" :title="group.title"
              class="left-panel__collapse-item">
              <div class="left-panel__image-grid">
                <LeftPanelTemplateCard
                  v-for="tpl in group.templates"
                  :key="tpl.id"
                  :template="tpl"
                  @dragstart="onDragStart($event, tpl)"
                />
              </div>
            </el-collapse-item>
          </el-collapse>
        </div>
      </div>
    </aside>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { getTopologyPanelGroups } from '@/constants/deviceProducts'
import { useProductCatalogStore } from '@/stores/productCatalog'
import LeftPanelTemplateCard from './LeftPanelTemplateCard.vue'
import useModelDnd from '../useModelDnd'

const { onDragStart } = useModelDnd()
const activeGroups = ref<string[]>([])
const hasInitializedActiveGroup = ref(false)
const catalog = useProductCatalogStore()
const panelGroups = computed(() => getTopologyPanelGroups(catalog.products))

watch(
  panelGroups,
  (groups) => {
    if (hasInitializedActiveGroup.value || !groups.length) return
    activeGroups.value = [groups[0].key]
    hasInitializedActiveGroup.value = true
  },
  { immediate: true },
)

</script>

<style lang="scss" scoped>
.left-panel-shell {
  position: relative;
  display: flex;
  height: 100%;
  width: 365px;
  flex-shrink: 0;
}

.left-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  width: 100%;
  background: rgba(19, 44, 84, 0.08);
  border-right: 1px solid rgba(15, 31, 61, 0.08);
  overflow: hidden;
  border-top-left-radius: 10px;
  border-bottom-left-radius: 10px;
  box-shadow: 6px 0 12px rgba(15, 31, 61, 0.08);
  background: var(--vt-bg-page);
  border: 2px solid var(--vt-border-color);
  border-radius: 4px;

  .left-panel__title {
    padding: 14px 16px;
    color: var(--vt-text-primary);
    background: var(--vt-bg-elevated);
    // border-bottom: 1px solid #e4e9f1;
    font-size: 16px;
    font-weight: 700;
  }

  .left-panel__categories {
    height: calc(100% - 44px);
    padding: 16px 6px;

    .left-panel__categories-longkuo {
      padding: 0 5px;
      overflow-y: auto;
      height: 100%;
    }
  }

  .left-panel__collapse {
    border: none;
    background: transparent;

    :deep(.left-panel__collapse-item .el-collapse-item__header) {
      height: calc(var(--vt-control-height-lg) - var(--vt-space-1));
      min-height: calc(var(--vt-control-height-lg) - var(--vt-space-1));
      padding: 0 var(--vt-space-2);
      margin-bottom: 0;
      gap: var(--vt-space-2);
      justify-content: flex-start;
      color: var(--vt-text-primary);
      background: transparent;
      border: none;
      border-radius: 0;
      box-shadow: none;
      backdrop-filter: none;
      font-size: var(--vt-font-size-base);
      font-weight: var(--vt-font-weight-semibold);
      line-height: var(--vt-line-height-normal);
      cursor: pointer;
    }

    :deep(.left-panel__collapse-item .el-collapse-item__header:hover) {
      color: var(--vt-color-primary);
      background: transparent;
    }

    :deep(.left-panel__collapse-item .el-collapse-item__title) {
      padding-left: 0;
    }

    :deep(.left-panel__collapse-item .el-collapse-item__arrow) {
      margin: 0;
      color: var(--vt-text-secondary);
      font-size: var(--vt-font-size-sm);
    }

    :deep(.left-panel__collapse-item .el-collapse-item__wrap) {
      border-bottom: none;
      border-radius: 0;
      background: transparent;
    }

    :deep(.left-panel__collapse-item .el-collapse-item__wrap .el-collapse-item__content) {
      padding: var(--vt-space-2);
      color: var(--vt-text-regular);
      background: transparent;
    }
  }

  .left-panel__collapse-item {
    margin-bottom: var(--vt-space-2);

    &:last-child {
      margin-bottom: 0;
    }
  }

  .left-panel__loading {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 8px 4px;
    font-size: 12px;
    color: var(--vt-text-secondary);
  }

  .left-panel__node-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .left-panel__device-filter {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 10px;
  }

  .left-panel__device-filter-label {
    font-size: 12px;
    font-weight: 600;
    color: var(--vt-text-regular);
    flex-shrink: 0;
  }

  .left-panel__device-filter-select {
    flex: 1;
    min-width: 0;
  }

  .left-panel__node-item {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 8px;
    border-radius: 6px;
    cursor: grab;
    transition: all 0.15s;
    border: 1px solid transparent;
  }

  .left-panel__node-item:hover {
    transform: translateX(2px);
  }

  .left-panel__node-item:active {
    cursor: grabbing;
  }

  .left-panel__node-icon {
    width: 30px;
    height: 30px;
    border-radius: 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;

    :deep(svg) {
      width: 16px;
      height: 16px;
    }

  }

  .left-panel__node-info {
    flex: 1;
    min-width: 0;
  }

  .left-panel__node-name {
    font-size: 12px;
    font-weight: 600;
    color: var(--vt-text-primary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .left-panel__node-desc {
    font-size: 10px;
    color: var(--vt-text-secondary);
    margin-top: 1px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .left-panel__image-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--vt-space-3);
  }

  .left-panel__tips {
    display: flex;
    align-items: flex-start;
    gap: 6px;
    padding: 10px 12px;
    background: rgba(74, 144, 217, 0.06);
    border-top: 1px solid rgba(15, 31, 61, 0.06);
    font-size: 11px;
    color: var(--vt-text-secondary);
    line-height: 1.6;
    flex-shrink: 0;

    .left-panel__tips-icon {
      flex-shrink: 0;
      margin-top: 1px;

      :deep(svg) {
        width: 14px;
        height: 14px;
        color: var(--vt-text-secondary) !important;
      }
    }
  }
}

// .left-panel {
//   background: var(--vt-bg-page);




//   .left-panel__collapse {
//     // :deep(.el-collapse-item__header),
//     // :deep(.el-collapse-item__header.is-active) {
//     //   min-height: 40px;
//     //   padding: 0 8px;
//     //   color: #1f1f1f;
//     //   background: var(--vt-bg-page);
//     //   border: 0;
//     //   border-bottom: 1px solid #edf1f6;
//     //   border-radius: 0;
//     // }

//     // :deep(.el-collapse-item__content) {
//     //   padding: 10px 0 14px;
//     //   background: var(--vt-bg-page);
//     //   border: 0;
//     // }
//   }

//   .left-panel__image-grid {
//     gap: 12px;
//   }

//   .left-panel__image-item {
//     min-height: 148px;
//     padding: 10px 8px;
//     border: 1px solid #e5eaf2;
//     border-radius: 8px;
//     background: var(--vt-bg-page);
//     box-shadow: 0 2px 6px rgba(31, 57, 100, 0.03);
//   }

//   .left-panel__image-item:hover {
//     border-color: #8bb5ff;
//     background: #f7faff;
//   }

//   .left-panel__image-thumb,
//   .left-panel__image-fallback {
//     width: 92px;
//     height: 92px;
//   }

//   .left-panel__image-label {
//     color: #3f4652;
//     font-size: 12px;
//   }

//   .left-panel__tips {
//     display: none;
//   }
// }
</style>
