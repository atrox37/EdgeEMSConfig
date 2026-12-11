<template>
  <div class="voltage-class setup-cloud-binding-preview">
    <div class="setup-cloud-binding-preview__shell">
      <h1 class="setup-cloud-binding-preview__page-title">Cloud activation</h1>
      <p class="setup-cloud-binding-preview__page-lead">
        Check the activation status of the gateway you are signed in to.
      </p>
      <template v-if="user.isLoggedIn">
        <p v-if="binding.loadError" role="alert">{{ binding.loadError }}</p>
        <p v-else-if="binding.config" role="status">
          {{ binding.config.status ? 'Activated' : 'Not activated' }}
        </p>
        <el-button type="primary" :loading="binding.refreshing" @click="host?.checkActivation()">
          Check activation status
        </el-button>
      </template>
      <router-link v-else :to="{ name: 'login', query: { redirect: route.fullPath } }">
        Sign in
      </router-link>
      <el-button @click="clearCloudBindingDeferral">Clear “skip” preference</el-button>
    </div>
    <CloudBindingPostLoginHost ref="host" />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRoute } from 'vue-router'
import CloudBindingPostLoginHost from '@/components/cloudBinding/CloudBindingPostLoginHost.vue'
import { useCloudBindingStore } from '@/stores/cloudBinding'
import { useUserStore } from '@/stores/user'
import { clearCloudBindingDeferral } from '@/utils/cloudBindingPostLogin'

const host = ref<InstanceType<typeof CloudBindingPostLoginHost> | null>(null)
const binding = useCloudBindingStore()
const user = useUserStore()
const route = useRoute()
</script>

<style scoped lang="scss">
.setup-cloud-binding-preview {
  width: 100%;
  height: 100%;
  min-height: 0;
  background: var(--vt-bg-page);
  overflow: auto;
  display: flex;
  justify-content: center;
  padding: var(--vt-space-8) var(--vt-space-5);
}

.setup-cloud-binding-preview__shell {
  max-width: 520px;
  display: flex;
  flex-direction: column;
  gap: $spacing-md;
}

.setup-cloud-binding-preview__page-title {
  margin: 0;
  font-size: var(--vt-font-size-xl);
  font-weight: var(--vt-font-weight-semibold);
}

.setup-cloud-binding-preview__page-lead {
  margin: 0;
  font-size: var(--vt-font-size-sm);
  color: var(--vt-text-secondary);
  line-height: 1.5;
}
</style>
