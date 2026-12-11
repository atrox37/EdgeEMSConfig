import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { activateCloudLink, cloudLinkFailureMessage, getCloudLink } from '@/api/cloudBinding'
import { useUserStore } from '@/stores/user'
import type { ActivateCloudLinkRequest, CloudLinkConfig } from '@/types/cloudBinding'
import { clearCloudBindingDeferral } from '@/utils/cloudBindingPostLogin'

const ACTIVATION_KEY = /^[A-Za-z0-9_-]{27}$/

function activationPayload(
  config: CloudLinkConfig,
  address: string,
  key: string,
): ActivateCloudLinkRequest {
  const url = address.trim()
  try {
    if ((!url && !config.url) || (url && (!/^https?:\/\//i.test(url) || !new URL(url).hostname))) {
      throw new Error()
    }
  } catch {
    throw new Error('Enter a valid HTTP or HTTPS cloud base URL.')
  }

  const newKey = key === config.key ? '' : key
  if (!newKey && !config.key) throw new Error('Enter the activation key.')
  if (newKey && !ACTIVATION_KEY.test(newKey)) {
    throw new Error(
      'The activation key must contain exactly 27 letters, digits, hyphens or underscores.',
    )
  }

  return {
    ...(url && url !== config.url ? { url } : {}),
    ...(newKey ? { key: newKey } : {}),
  }
}

export const useCloudBindingStore = defineStore('cloudBinding', () => {
  const user = useUserStore()
  const config = ref<CloudLinkConfig | null>(null)
  const refreshing = ref(false)
  const activating = ref(false)
  const loadError = ref<string>()
  let session = 0
  let pendingLoad: Promise<boolean> | undefined

  watch(
    () => user.isLoggedIn,
    (loggedIn) => {
      if (loggedIn) return
      session += 1
      pendingLoad = undefined
      config.value = null
      loadError.value = undefined
      refreshing.value = false
      activating.value = false
    },
    { flush: 'sync' },
  )

  async function load(currentSession: number) {
    try {
      const result = await getCloudLink()
      if (currentSession !== session) return false
      config.value = result
      return true
    } catch (error) {
      if (currentSession === session) loadError.value = cloudLinkFailureMessage(error, 'lookup')
      return false
    } finally {
      if (currentSession === session) {
        refreshing.value = false
        pendingLoad = undefined
      }
    }
  }

  function refresh(): Promise<boolean> {
    if (pendingLoad) return pendingLoad
    if (!user.isLoggedIn || activating.value) return Promise.resolve(false)
    refreshing.value = true
    loadError.value = undefined
    pendingLoad = load(session)
    return pendingLoad
  }

  async function activate(
    address: string,
    key: string,
  ): Promise<{ success: boolean; message?: string }> {
    if (!user.isLoggedIn || !config.value || refreshing.value || activating.value) {
      return { success: false }
    }

    let payload: ActivateCloudLinkRequest
    try {
      payload = activationPayload(config.value, address, key)
    } catch (error) {
      return { success: false, message: (error as Error).message }
    }

    const currentSession = session
    activating.value = true
    try {
      const result = await activateCloudLink(payload)
      if (currentSession !== session) return { success: false }
      config.value = result
      loadError.value = undefined
      clearCloudBindingDeferral()
      return { success: true }
    } catch (error) {
      return currentSession === session
        ? {
            success: false,
            message: cloudLinkFailureMessage(error, 'activation'),
          }
        : { success: false }
    } finally {
      if (currentSession === session) activating.value = false
    }
  }

  return { config, refreshing, activating, loadError, refresh, activate }
})
