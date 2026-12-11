import { flushPromises, mount } from '@vue/test-utils'
import { ElMenu, ElMenuItem, ElSubMenu } from 'element-plus'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { createMemoryHistory, createRouter, type RouteRecordRaw } from 'vue-router'
import Sidebar from '@/layout/Sidebar.vue'
import { staticRoutes } from '../static-routes'

const { globalStore, userStore } = vi.hoisted(() => ({
  globalStore: { isCollapse: false },
  userStore: { userInfo: { role: { name_en: 'Admin' } } },
}))

vi.mock('@/stores/global', () => ({ useGlobalStore: () => reactive(globalStore) }))
vi.mock('@/stores/user', () => ({ useUserStore: () => reactive(userStore) }))

const page = { render: () => null }

function stubRouteComponents(route: RouteRecordRaw): RouteRecordRaw {
  return {
    ...route,
    ...(route.component ? { component: page } : {}),
    ...(route.children ? { children: route.children.map(stubRouteComponents) } : {}),
  } as RouteRecordRaw
}

async function setup(path: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: staticRoutes.map(stubRouteComponents),
  })
  await router.push(path)
  const wrapper = mount(Sidebar, {
    global: { plugins: [router], components: { ElMenu, ElMenuItem, ElSubMenu } },
  })
  await flushPromises()
  return { wrapper, router }
}

afterEach(() => {
  globalStore.isCollapse = false
  userStore.userInfo.role.name_en = 'Admin'
})

describe('Configuration sidebar', () => {
  it('shows all desktop groups and highlights the group and menu item for a deep link', async () => {
    const { wrapper, router } = await setup('/channelConfiguration/templates/detail')
    try {
      const groups = wrapper.findAll('.el-sub-menu')
      expect(groups.map((group) => group.attributes('aria-label'))).toEqual([
        'Device Setup',
        'Business Setup',
        'System Setup',
      ])
      expect(
        groups.map((group) => group.findAll('.el-menu-item').map((item) => item.text())),
      ).toEqual([
        ['Channel Config', 'Model Config', 'Topology Config'],
        ['Rule Chain Config', 'Alarm Config', 'Home Config'],
        ['System Config', 'User Config', 'Audit Logs'],
      ])
      expect(wrapper.get('.el-menu-item.is-active').text()).toBe('Channel Config')
      expect(groups[0].classes()).toContain('sidebar__group--active')

      await router.push('/ruleConfiguration/ruleChainEditor/1')
      await flushPromises()
      expect(wrapper.get('.el-menu-item.is-active').text()).toBe('Rule Chain Config')
      expect(groups[1].classes()).toContain('sidebar__group--active')
      expect(groups[0].classes()).not.toContain('sidebar__group--active')

      await groups[2].findAll('.el-menu-item')[0].trigger('click')
      await flushPromises()
      expect(router.currentRoute.value.path).toBe('/systemConfig/network')
      expect(wrapper.get('.el-menu-item.is-active').text()).toBe('System Config')
    } finally {
      wrapper.unmount()
    }
  })

  it('toggles one desktop group at a time and opens the group for a deep link', async () => {
    const { wrapper, router } = await setup('/channelConfiguration')
    try {
      const [device, business, system] = wrapper.findAll('button.sidebar__group-heading')
      const expanded = () =>
        [device, business, system].map((group) => group.attributes('aria-expanded'))
      expect(expanded()).toEqual(['true', 'false', 'false'])

      await device.trigger('click')
      expect(expanded()).toEqual(['false', 'false', 'false'])
      expect(wrapper.get('.sidebar__group--active').attributes('aria-label')).toBe('Device Setup')

      await business.trigger('click')
      expect(expanded()).toEqual(['false', 'true', 'false'])
      await system.trigger('click')
      expect(expanded()).toEqual(['false', 'false', 'true'])

      await router.push('/ruleConfiguration/ruleChainEditor/1')
      await flushPromises()
      expect(expanded()).toEqual(['false', 'true', 'false'])
    } finally {
      wrapper.unmount()
    }
  })

  it('filters administrator-only entries and retains collapsed popovers', async () => {
    userStore.userInfo.role.name_en = 'Engineer'
    const { wrapper } = await setup('/systemConfig/mqtt')
    try {
      expect(wrapper.findAll('.el-menu-item').map((item) => item.text())).not.toContain(
        'User Config',
      )

      await wrapper.get('button[aria-label="Collapse sidebar"]').trigger('click')
      await flushPromises()
      expect(wrapper.get('.el-menu').classes()).toContain('el-menu--collapse')

      const button = wrapper.get('button[aria-label="Business Setup"]')
      await button.trigger('click')
      await flushPromises()
      expect(
        wrapper.get('.el-sub-menu[aria-label="Business Setup"]').attributes('aria-expanded'),
      ).toBe('true')
      await button.trigger('keydown', { key: 'Escape' })
      expect(
        wrapper.get('.el-sub-menu[aria-label="Business Setup"]').attributes('aria-expanded'),
      ).toBe('false')

      await wrapper.get('button[aria-label="Expand sidebar"]').trigger('click')
      await flushPromises()
      expect(wrapper.get('.el-sub-menu.sidebar__group--active').attributes('aria-label')).toBe(
        'System Setup',
      )
      expect(wrapper.get('.el-menu-item.is-active').text()).toBe('System Config')
    } finally {
      wrapper.unmount()
    }
  })
})
