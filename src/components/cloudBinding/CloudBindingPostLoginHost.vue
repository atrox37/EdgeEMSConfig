<template>
  <div class="cloud-binding-post-login-host">
    <CloudAccountBindingPanel ref="panelRef" dialog-only />
    <CloudBindingPostLoginDialog
      v-model="postLoginVisible"
      @setup="onSetupFromPostLogin"
      @skip="onSkipPostLogin"
    />
    <CloudBindingReminderDialog
      v-model="reminderVisible"
      @setup="onSetupFromReminder"
      @dismiss="reminderVisible = false"
    />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import CloudAccountBindingPanel from './CloudAccountBindingPanel.vue'
import CloudBindingPostLoginDialog from './CloudBindingPostLoginDialog.vue'
import CloudBindingReminderDialog from './CloudBindingReminderDialog.vue'
import { useCloudBindingStore } from '@/stores/cloudBinding'
import { useUserStore } from '@/stores/user'
import {
  deferCloudBinding,
  hasShownBindingReminderThisSession,
  isCloudBindingDeferred,
  markBindingReminderShownThisSession,
} from '@/utils/cloudBindingPostLogin'

const userStore = useUserStore()
const binding = useCloudBindingStore()
const panelRef = ref<InstanceType<typeof CloudAccountBindingPanel> | null>(null)
const postLoginVisible = ref(false)
const reminderVisible = ref(false)
let checkSequence = 0

async function checkActivation() {
  if (!userStore.isLoggedIn) return
  const check = ++checkSequence
  const loaded = await binding.refresh()
  if (
    !loaded ||
    check !== checkSequence ||
    !userStore.isLoggedIn ||
    binding.config?.status !== false
  )
    return

  if (!isCloudBindingDeferred()) {
    postLoginVisible.value = true
  } else if (!hasShownBindingReminderThisSession()) {
    markBindingReminderShownThisSession()
    reminderVisible.value = true
  }
}

function onSetupFromPostLogin() {
  postLoginVisible.value = false
  panelRef.value?.openConfigure()
}

function onSkipPostLogin() {
  deferCloudBinding()
  postLoginVisible.value = false
}

function onSetupFromReminder() {
  reminderVisible.value = false
  panelRef.value?.openConfigure()
}

watch(
  () => userStore.isLoggedIn,
  (loggedIn) => {
    if (loggedIn) {
      void checkActivation()
    } else {
      checkSequence += 1
      postLoginVisible.value = false
      reminderVisible.value = false
    }
  },
  { immediate: true },
)

watch(
  () => binding.config?.status,
  (activated) => {
    if (activated) {
      postLoginVisible.value = false
      reminderVisible.value = false
    }
  },
)

onBeforeUnmount(() => {
  checkSequence += 1
})
defineExpose({ checkActivation })
</script>

<style scoped>
.cloud-binding-post-login-host {
  display: contents;
}
</style>
