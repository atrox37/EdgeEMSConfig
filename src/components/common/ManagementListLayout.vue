<template>
  <section class="voltage-class management-list" :aria-label="title">
    <div class="management-list__filters">
      <slot name="filters" />
      <button
        type="button"
        class="management-list__refresh"
        aria-label="Refresh list"
        title="Refresh list"
        :disabled="loading"
        @click="$emit('refresh')"
      >
        <AppIcon name="i-tabler-refresh" />
      </button>
    </div>
    <div v-if="$slots.actions" class="management-list__actions">
      <slot name="actions" />
    </div>
    <div class="management-list__table">
      <slot />
    </div>
    <div class="management-list__pagination">
      <el-pagination
        :current-page="page"
        :page-size="pageSize"
        :page-sizes="[10, 20, 50, 100]"
        :total="total"
        :disabled="loading"
        layout="total, prev, pager, next, sizes"
        @current-change="$emit('page-change', $event)"
        @size-change="$emit('size-change', $event)"
      />
    </div>
    <slot name="dialog" />
  </section>
</template>

<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue'

defineProps<{
  title: string
  page: number
  pageSize: number
  total: number
  loading: boolean
}>()

defineEmits<{
  refresh: []
  'page-change': [page: number]
  'size-change': [size: number]
}>()
</script>

<style scoped lang="scss">
@use '@/assets/styles/components/management-list-layout' as listLayout;

.management-list {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;

  &__filters {
    @include listLayout.filter-row;

    :deep(.el-form--inline) {
      display: flex;
      flex: 1;
      flex-wrap: wrap;
      min-width: 0;
      gap: var(--vt-space-2) var(--vt-space-6);
    }

    :deep(.el-form-item) {
      margin: 0;
    }

    :deep(.el-input),
    :deep(.el-select) {
      width: var(--vt-field-width);
    }
  }

  &__refresh {
    display: grid;
    flex: 0 0 var(--vt-control-height);
    place-items: center;
    height: var(--vt-control-height);
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--vt-color-primary);
    font-size: var(--vt-control-height);
    cursor: pointer;

    &:hover:not(:disabled) {
      color: var(--vt-color-primary-hover);
    }

    &:focus-visible {
      outline: 1px solid currentColor;
    }

    &:disabled {
      opacity: var(--vt-opacity-disabled);
      cursor: default;
    }
  }

  &__actions {
    @include listLayout.action-row;
  }

  &__table {
    flex: 1;
    min-height: 0;
    min-width: 0;
    margin-inline: var(--vt-space-5);
  }

  &__pagination {
    @include listLayout.pagination-row;
    overflow-x: auto;
    padding: 0 var(--vt-space-5) 22px;
  }
}
.management-list :deep(.el-table__body-wrapper .management-list__control-cell .cell) {
  display: flex;
  align-items: center;
}

.management-list :deep(.el-table .el-tag) {
  height: 20px;
}

.management-list :deep(.el-table .el-switch) {
  height: 22px;
}

.management-list :deep(.management-list__row-action.el-button) {
  min-height: 20px;
  height: 20px;
  padding: 0 var(--vt-space-1);
  color: var(--vt-text-primary);
  background: transparent;
  text-decoration: none;

  &:not(.is-disabled):hover {
    color: var(--vt-color-primary);
  }

  &.el-button--danger:not(.is-disabled):hover {
    color: var(--vt-color-danger);
  }

  &.is-disabled {
    color: var(--vt-text-disabled);
  }

  &:focus-visible {
    outline: 1px solid var(--vt-color-primary);
    outline-offset: -1px;
  }
}

.management-list :deep(.management-list__row-action-icon) {
  flex: 0 0 14px;
  width: 14px;
  height: 14px;
  margin-right: 4px;
}

@media (max-width: 500px) {
  .management-list__filters {
    :deep(.el-form-item) {
      width: 100%;
      flex-wrap: wrap;
    }

    :deep(.el-form-item__content) {
      min-width: 0;
      flex-basis: 100%;
    }

    :deep(.el-input),
    :deep(.el-select) {
      width: min(100%, var(--vt-field-width));
    }
  }
}

:global(.el-dialog.management-editor) {
  max-height: calc(100vh - 32px);
}

:global(.management-editor .el-dialog__body) {
  min-height: 0;
  overflow: auto;
}

@media (max-width: 560px) {
  :global(.management-editor .el-form-item) {
    flex-direction: column;
  }

  :global(.management-editor .el-form-item__label) {
    width: auto !important;
  }

  :global(.management-editor .el-form-item__content) {
    width: 100%;
    min-width: 0 !important;
  }
}
</style>
