import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import ElementPlus, { ElSelect } from 'element-plus'
import type { RuleCard } from '@/types/ruleConfiguration'
import ActionPeriodDelta from '../ActionPeriodDelta.vue'

vi.mock('@/api/devicesManagement', () => ({
  getAllInstances: async () => ({ data: { list: [{ id: 1, name: 'PV Inverter' }] } }),
  getInstancePoints: async () => ({
    data: {
      measurements: {
        102: { measurement_id: 102, name: 'Total energy', unit: 'kWh' },
        205: { measurement_id: 205, name: 'Annual energy', unit: 'kWh' },
      },
      properties: {},
    },
  }),
}))

enableAutoUnmount(afterEach)

function openForm(overrides: Record<string, unknown> = {}) {
  const cardData: RuleCard = {
    id: 'delta',
    type: 'action-periodDelta',
    label: 'Period Delta',
    description: '',
    config: {
      period: 'daily',
      input: { instance: 1, pointType: 'measurement' },
      output: { instance: 1, pointType: 'measurement' },
      wires: { default: ['end'] },
      ...overrides,
    },
  }
  return mount(ActionPeriodDelta, {
    props: { cardData },
    global: { plugins: [ElementPlus] },
    attachTo: document.body,
  })
}

describe('Period Delta configuration', () => {
  it('finds source and target points by name or ID and saves the selected yearly period', async () => {
    const form = openForm()
    await flushPromises()
    expect(form.get('.period-delta-form__fields > :first-child').text()).toContain('Basic Settings')
    expect(form.get('[role="radiogroup"]').text()).toMatch(
      /Daily.*Weekly.*Monthly.*Quarterly.*Yearly/s,
    )
    const selects = form.findAllComponents(ElSelect)
    for (const [select, query, label] of [
      [selects[2], 'total energy', 'Total energy'],
      [selects[5], 'M205', 'Annual energy'],
    ] as const) {
      await select.get('.el-select__wrapper').trigger('click')
      const input = select.get('input')
      await input.setValue(query)
      await flushPromises()
      const list = document.getElementById(input.attributes('aria-controls') ?? '')
      const options = [...(list?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])]
      const option = options.find((element) => element.textContent?.trim() === label)
      expect(option).toBeDefined()
      expect(option?.style.display).not.toBe('none')
      expect(options.filter((element) => element.style.display !== 'none')).toHaveLength(1)
      option?.click()
      await flushPromises()
      expect(select.get('.el-select__placeholder').text()).toBe(label)
    }
    await form.get('input[type="radio"][value="yearly"]').setValue(true)

    expect((await form.vm.validateForm()).data.config).toMatchObject({
      period: 'yearly',
      input: { point: 102, point_name: 'Total energy' },
      output: { point: 205, point_name: 'Annual energy' },
      wires: { default: ['end'] },
    })
  })

  it('preserves a legacy target ID and still allows entering a target ID outside the list', async () => {
    const form = openForm({
      output: { instance_id: 1, pointType: 'measurement', point_id: 999, point_name: 'Old target' },
    })
    await flushPromises()
    const target = form.findAllComponents(ElSelect)[5]
    expect(target.get('.el-select__placeholder').text()).toBe('Old target')
    expect((await form.vm.validateForm()).data.config?.output?.point_id).toBe(999)

    await target.get('.el-select__wrapper').trigger('click')
    const input = target.get('input')
    await input.setValue('M1000')
    await flushPromises()
    const list = document.getElementById(input.attributes('aria-controls') ?? '')
    const option = list?.querySelector<HTMLElement>('[role="option"]')
    expect(option?.textContent?.trim()).toBe('M1000')
    option?.click()
    await flushPromises()
    expect(target.get('.el-select__placeholder').text()).toBe('1000')
    expect((await form.vm.validateForm()).data.config?.output).toMatchObject({
      instance_id: 1,
      point_id: 1000,
      point: 1000,
    })
  })
})
