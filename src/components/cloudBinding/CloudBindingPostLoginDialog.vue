<template>
  <el-dialog
    v-model="visible"
    class="cloud-binding-post-login"
    title="Cloud account binding"
    width="480px"
    align-center
    append-to-body
    modal-class="cloud-binding-modal-overlay"
    :close-on-click-modal="false"
    @closed="emit('closed')"
  >
    <p class="cloud-binding-post-login__lead">This device has not been activated.</p>
    <p class="cloud-binding-post-login__hint">
      Use your organization’s activation key to register this device. You can also do this later
      under System Config → Cloud Link.
    </p>
    <template #footer>
      <el-button @click="emit('skip')">Skip for now</el-button>
      <el-button type="primary" @click="emit('setup')">Set up binding</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
const visible = defineModel<boolean>({ required: true })

const emit = defineEmits<{
  closed: []
  setup: []
  skip: []
}>()
</script>

<style scoped lang="scss">
.cloud-binding-post-login__lead {
  margin: 0 0 $spacing-sm;
  font-size: $font-size-base;
  color: $text-color-primary;
  line-height: 1.5;
}

.cloud-binding-post-login__hint {
  margin: 0;
  font-size: $font-size-small;
  color: $text-color-secondary;
  line-height: 1.5;
}
</style>
