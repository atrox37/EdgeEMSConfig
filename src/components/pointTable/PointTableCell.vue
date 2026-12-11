<script setup lang="ts">
defineProps<{
  isEditing?: boolean
  fieldClass?: string | string[] | Record<string, boolean>
  error?: string
  invalid?: boolean
}>()
</script>

<template>
  <component :is="isEditing ? 'div' : 'span'" :class="isEditing ? 'point-table__cell' : fieldClass">
    <template v-if="isEditing">
      <div
        class="point-table__cell-body"
        :class="[fieldClass, invalid || error ? 'point-table__cell-body--invalid' : '']"
      >
        <el-tooltip
          :disabled="!error"
          :content="error"
          placement="bottom-start"
          :show-after="200"
          :teleported="true"
          popper-class="point-table__popper--validation"
        >
          <div class="point-table__cell-edit">
            <slot name="edit" />
          </div>
        </el-tooltip>
      </div>
    </template>
    <slot v-else name="display" />
  </component>
</template>
