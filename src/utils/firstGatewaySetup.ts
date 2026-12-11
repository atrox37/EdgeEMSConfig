const STORAGE_KEY = 'monarch-first-gateway-setup-seen'

function readSetupPreviewQuery(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return new URLSearchParams(window.location.search).get('setupPreview') === '1'
  } catch {
    return false
  }
}

/** 允许停留在 /setup（如已登录冷启动），便于截图/走查 UI */
export function isSetupRoutePreviewAllowed(): boolean {
  if (import.meta.env.VITE_SETUP_PREVIEW === '1') return true
  return readSetupPreviewQuery()
}

/** 模拟「首次打开」：忽略 localStorage，且 Skip/完成不写回 */
export function shouldForceFirstSetupFlow(): boolean {
  return readSetupPreviewQuery()
}

export function hasGatewayFirstSetupBeenSeen(): boolean {
  if (shouldForceFirstSetupFlow()) return false
  try {
    return localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    // 读取失败时按“未初始化”处理，确保首次流程不会被跳过
    return false
  }
}

export function markGatewayFirstSetupSeen(): void {
  if (shouldForceFirstSetupFlow()) return
  try {
    localStorage.setItem(STORAGE_KEY, '1')
  } catch {
    /* ignore */
  }
}
