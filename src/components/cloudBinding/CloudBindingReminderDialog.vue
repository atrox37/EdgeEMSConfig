<template>
  <el-dialog
    v-model="visible"
    class="cloud-binding-reminder"
    title="Cloud binding reminder"
    width="440px"
    align-center
    append-to-body
    modal-class="cloud-binding-modal-overlay"
    @closed="emit('closed')"
  >
    <p class="cloud-binding-reminder__text">
      Cloud account binding is still not configured. Bind when ready under
      <strong>System Config → Cloud Link</strong>
      .
    </p>
    <template #footer>
      <el-button @click="emit('dismiss')">Remind me later</el-button>
      <el-button type="primary" @click="emit('setup')">Set up binding</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
const visible = defineModel<boolean>({ required: true })

const emit = defineEmits<{
  closed: []
  dismiss: []
  setup: []
}>()
</script>

<style scoped lang="scss">
.cloud-binding-reminder__text {
  margin: 0;
  font-size: $font-size-small;
  color: $text-color-secondary;
  line-height: 1.5;
}
</style>
