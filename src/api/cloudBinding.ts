import type { ActivateCloudLinkRequest, CloudLinkConfig } from '@/types/cloudBinding'
import { Request, type RequestConfig } from '@/utils/request'

const CLOUD_LINK_PATH = '/api/v1/cloud-link'
const CLOUD_LINK_REQUEST: RequestConfig = {
  timeout: 20_000,
  requireSuccess200: true,
  skipGlobalLoading: true,
  showErrorMessage: false,
}

function readConfig(data: CloudLinkConfig, requireActivated = false): CloudLinkConfig {
  if (
    typeof data?.url !== 'string' ||
    typeof data.key !== 'string' ||
    (data.key !== '' && !/^[A-Za-z0-9_-]{4}\*{19}[A-Za-z0-9_-]{4}$/.test(data.key)) ||
    typeof data.status !== 'boolean' ||
    typeof data.device_sn !== 'string' ||
    (requireActivated && !data.status)
  ) {
    throw new Error('Invalid cloud activation response')
  }

  const { url, key, status, device_sn } = data
  return { url, key, status, device_sn }
}

export async function getCloudLink(): Promise<CloudLinkConfig> {
  const response = await Request.get<CloudLinkConfig>(
    CLOUD_LINK_PATH,
    undefined,
    CLOUD_LINK_REQUEST,
  )
  return readConfig(response.data)
}

export async function activateCloudLink(
  payload: ActivateCloudLinkRequest,
): Promise<CloudLinkConfig> {
  const response = await Request.post<CloudLinkConfig>(
    `${CLOUD_LINK_PATH}/activate`,
    payload,
    CLOUD_LINK_REQUEST,
  )
  return readConfig(response.data, true)
}

export function cloudLinkFailureMessage(
  error: unknown,
  operation: 'lookup' | 'activation' | 'sync',
): string | undefined {
  const failure = error as {
    code?: string
    config?: { signal?: AbortSignal }
    response?: {
      status?: number
      data?: { error?: { message?: string }; message?: string }
    }
  } | null
  const response = failure?.response
  if (
    response?.status === 401 ||
    failure?.config?.signal?.reason === 'request canceled' ||
    failure?.code === 'ERR_CANCELED'
  ) {
    return undefined
  }

  const message = operation === 'sync' ? response?.data?.message : response?.data?.error?.message
  if (typeof message === 'string' && message.trim()) return message

  if (operation === 'lookup') {
    return response?.status === 404
      ? 'Activation is unavailable on this gateway. Check its software version.'
      : 'Unable to check device activation. Reopen the activation dialog to try again.'
  }
  if (operation === 'activation') {
    return response && response.status !== 504
      ? 'Device activation failed. Try again.'
      : 'Activation result not confirmed. You can retry with the same key.'
  }
  if (response?.status === 409) {
    return 'Check the device activation status before synchronizing again.'
  }
  return response
    ? 'Could not send the device sync message. Try again.'
    : 'Sync result not confirmed.'
}
