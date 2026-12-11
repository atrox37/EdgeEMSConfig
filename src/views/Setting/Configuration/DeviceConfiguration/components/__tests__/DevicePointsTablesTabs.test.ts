import { mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { expect, it, vi } from 'vitest'
import DevicePointsTablesTabs from '../DevicePointsTablesTabs.vue'

it.each(['points', 'routing'] as const)(
  'shows only measurement and action tabs in %s view',
  (viewMode) => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
    const wrapper = mount(DevicePointsTablesTabs, {
      props: {
        activeTab: 'measurement',
        viewMode,
        editFilters: [],
        isEditing: false,
        isPublish: false,
        measurementRows: [],
        actionRows: [],
        originalPointsData: { measurement: [], action: [] },
        channelsForRouting: [],
      },
      global: {
        plugins: [ElementPlus],
        stubs: {
          DevicePointTablePoints: true,
          DevicePointTableRouting: true,
          PointsTablesStatusFilter: true,
        },
      },
    })

    try {
      const tabs = wrapper.findAll('[role="tab"]')
      expect(tabs.map((tab) => tab.text())).toEqual(['measurement', 'action'])
      expect(tabs[0].attributes('aria-selected')).toBe('true')
    } finally {
      wrapper.unmount()
      vi.unstubAllGlobals()
    }
  },
)
