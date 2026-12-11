const KEY_DEFERRED = 'monarch-cloud-binding-deferred'
const SESSION_REMINDER_KEY = 'monarch-cloud-binding-reminder-shown'

export function isCloudBindingDeferred(): boolean {
  if (typeof localStorage === 'undefined') return false
  try {
    return localStorage.getItem(KEY_DEFERRED) === '1'
  } catch {
    return false
  }
}

export function deferCloudBinding(): void {
  try {
    localStorage.setItem(KEY_DEFERRED, '1')
  } catch {
    /* ignore */
  }
}

export function clearCloudBindingDeferral(): void {
  try {
    localStorage.removeItem(KEY_DEFERRED)
  } catch {
    /* ignore */
  }
}

export function hasShownBindingReminderThisSession(): boolean {
  if (typeof sessionStorage === 'undefined') return true
  try {
    return sessionStorage.getItem(SESSION_REMINDER_KEY) === '1'
  } catch {
    return true
  }
}

export function markBindingReminderShownThisSession(): void {
  try {
    sessionStorage.setItem(SESSION_REMINDER_KEY, '1')
  } catch {
    /* ignore */
  }
}
