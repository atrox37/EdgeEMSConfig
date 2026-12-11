import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createMemoryHistory,
  createRouter,
  type NavigationGuard,
  type RouteLocationNormalized,
} from 'vue-router'
import { staticRoutes } from '../static-routes'

const { beforeEachGuard, showError, userStore } = vi.hoisted(() => ({
  beforeEachGuard: vi.fn<(guard: NavigationGuard) => void>(),
  showError: vi.fn(),
  userStore: {
    isLoggedIn: true,
    token: 'token',
    userInfo: { role: { name_en: 'Admin' } },
  },
}))

vi.mock('../index', () => ({ router: { beforeEach: beforeEachGuard } }))
vi.mock('@/utils/request', () => ({ cancelAllPendingRequests: vi.fn() }))
vi.mock('@/utils/firstGatewaySetup', () => ({ hasGatewayFirstSetupBeenSeen: () => true }))
vi.mock('@/stores/configOperation', () => ({ useConfigOperationStore: () => ({ busy: false }) }))
vi.mock('@/stores/user', () => ({ useUserStore: () => userStore }))
vi.mock('element-plus', () => ({ ElMessage: { error: showError } }))

import '../guard'

const router = createRouter({ history: createMemoryHistory(), routes: staticRoutes })
const guard = beforeEachGuard.mock.calls[0][0]

async function navigate(path: string) {
  const next = vi.fn()
  // router.resolve() 的 name 可能为 null，NavigationGuard 的入参要求非 null，
  // 这里断言为守卫实际接受的类型；守卫内部只读 path/meta。
  const to = router.resolve(path) as unknown as RouteLocationNormalized
  await guard.call(undefined, to, router.currentRoute.value, next)
  return next
}

beforeEach(() => {
  userStore.userInfo.role.name_en = 'Admin'
  showError.mockClear()
})

describe('Management route permissions', () => {
  it('allows administrators to open the user management route', async () => {
    expect(await navigate('/userManagement')).toHaveBeenCalledWith()
    expect(showError).not.toHaveBeenCalled()
  })

  it('redirects engineers from direct user management URLs', async () => {
    userStore.userInfo.role.name_en = 'Engineer'

    expect(await navigate('/userManagement')).toHaveBeenCalledWith({
      name: 'channelConfiguration',
      replace: true,
    })
    expect(showError).toHaveBeenCalled()
  })

  it('allows engineers to open alarm management', async () => {
    userStore.userInfo.role.name_en = 'Engineer'

    expect(await navigate('/alarmManagement')).toHaveBeenCalledWith()
    expect(showError).not.toHaveBeenCalled()
  })
})
