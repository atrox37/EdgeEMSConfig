import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DOMWrapper, flushPromises, mount } from '@vue/test-utils'
import { defineComponent, ref } from 'vue'
import ElementPlus, { ElButton, ElSelect } from 'element-plus'
import {
  createInstance,
  getInstanceDetail,
  getProductPoints,
  updateInstance,
} from '@/api/devicesManagement'
import type {
  DeviceInstanceDetailResponse,
  ProductPointsResponse,
  ProductProperty,
} from '@/types/deviceConfiguration'
import type { ApiResponse } from '@/types/user'
import InstanceDetailDialog from '../InstanceDetailDialog.vue'

vi.mock('@/api/devicesManagement', () => ({
  createInstance: vi.fn(),
  getInstanceDetail: vi.fn(),
  getProductPoints: vi.fn(),
  updateInstance: vi.fn(),
}))

const Dialog = defineComponent({
  setup(_, { expose }) {
    expose({ dialogVisible: ref(false) })
  },
  template: '<div><slot name="dialog-body" /><slot name="dialog-footer" /></div>',
})

function productResponse(
  productName: string,
  properties: ProductProperty[],
): ApiResponse<ProductPointsResponse> {
  return {
    success: true,
    code: 200,
    message: '',
    data: { product: { product_name: productName, measurements: [], properties } },
  }
}

function mountDialog() {
  return mount(InstanceDetailDialog, {
    props: {
      productOptions: [
        { label: 'Battery', value: 'Battery' },
        { label: 'Station', value: 'Station' },
      ],
    },
    global: {
      plugins: [ElementPlus],
      stubs: { FormDialog: Dialog, LightCollapseCard: { template: '<section><slot /></section>' } },
    },
  })
}

const stationCoordinates: ProductProperty[] = [
  { property_id: 2, name: 'Longitude', unit: null, type: 'string' },
  { property_id: 3, name: 'Latitude', unit: null, type: 'string' },
]

let wrapper: ReturnType<typeof mountDialog>
const button = (label: string) =>
  wrapper.findAllComponents(ElButton).find((item) => item.text() === label)!
const propertyInput = (label: string) =>
  wrapper
    .findAll('.instance-detail__property')
    .find((item) => item.get('label').text() === label + ':')!
    .get('input')
const selectProduct = (name: string) =>
  wrapper.getComponent(ElSelect).vm.$emit('update:modelValue', name)

beforeEach(async () => {
  vi.resetAllMocks()
  vi.mocked(createInstance).mockResolvedValue({ success: true, data: { instance_id: 42 } })
  wrapper = mountDialog()
  await wrapper.vm.open(null)
})
afterEach(() => wrapper.unmount())

describe('creating an instance with product properties', () => {
  it('submits typed values with the instance and skips blank properties', async () => {
    vi.mocked(getProductPoints).mockResolvedValue(
      productResponse('Battery', [
        { property_id: 1, name: 'Max Power', unit: 'kW', type: 'number' },
        { property_id: 2, name: 'Serial Number', unit: null, type: 'string' },
        { property_id: 3, name: 'Capacity', unit: 'kWh', type: 'number' },
      ]),
    )

    await wrapper.get('input[placeholder="Please enter instance name"]').setValue('Battery 1')
    selectProduct('Battery')
    await flushPromises()
    const numericInput = propertyInput('Max Power')
    expect(
      numericInput.element.closest('.el-input')?.querySelector('.el-input__suffix')?.textContent,
    ).toBe('kW')
    await numericInput.setValue('bad')
    expect(button('Submit').props('disabled')).toBe(true)
    await numericInput.setValue('0')
    await propertyInput('Serial Number').setValue('001')
    await button('Submit').trigger('click')
    await flushPromises()

    expect(createInstance).toHaveBeenCalledWith({
      instance_name: 'Battery 1',
      product_name: 'Battery',
      properties: { 'Max Power': 0, 'Serial Number': '001' },
    })
    expect(wrapper.emitted('created')).toHaveLength(1)
  })

  it('offers the template options and saves the selected option', async () => {
    const options = ['residential', 'commercial', 'industrial', 'datacenter']
    vi.mocked(getProductPoints).mockResolvedValue(
      productResponse('Station', [
        ...stationCoordinates,
        { property_id: 5, name: 'Station Type', unit: null, type: 'string', options },
      ]),
    )
    selectProduct('Station')
    await flushPromises()
    await propertyInput('Longitude').setValue('116.4')
    await propertyInput('Latitude').setValue('39.9')
    const field = wrapper
      .findAll('.instance-detail__property')
      .find((item) => item.text().includes('Station Type:'))!
    await field.get('.el-select__wrapper').trigger('click')
    await flushPromises()
    const menuId = field.get('[role="combobox"]').attributes('aria-controls')
    const menuOptions = new DOMWrapper(document.getElementById(menuId)!).findAll('[role="option"]')
    expect(menuOptions.map((option) => option.text())).toEqual(options)
    await menuOptions[1].trigger('click')
    await wrapper.get('input[placeholder="Please enter instance name"]').setValue('Station 1')
    await button('Submit').trigger('click')
    await flushPromises()
    expect(createInstance).toHaveBeenCalledWith({
      instance_name: 'Station 1',
      product_name: 'Station',
      properties: { Longitude: '116.4', Latitude: '39.9', 'Station Type': 'commercial' },
    })
  })

  it('requires both station coordinates on create and accepts zero', async () => {
    vi.mocked(getProductPoints).mockResolvedValue(productResponse('Station', stationCoordinates))
    selectProduct('Station')
    await flushPromises()
    const requiredLabels = wrapper.findAll('.instance-detail__property.is-required label')
    expect(requiredLabels.map((label) => label.text())).toEqual(['Longitude:', 'Latitude:'])
    await wrapper.get('input[placeholder="Please enter instance name"]').setValue('Station 1')
    expect(button('Submit').props('disabled')).toBe(true)

    await propertyInput('Longitude').setValue('0')
    await propertyInput('Latitude').setValue('   ')
    expect(button('Submit').props('disabled')).toBe(true)
    expect(createInstance).not.toHaveBeenCalled()

    await propertyInput('Latitude').setValue('0')
    await button('Submit').trigger('click')
    await flushPromises()
    expect(createInstance).toHaveBeenCalledWith({
      instance_name: 'Station 1',
      product_name: 'Station',
      properties: { Longitude: '0', Latitude: '0' },
    })
  })

  it('discards previous values and ignores a stale response after a product change', async () => {
    let resolveBattery!: (response: ApiResponse<ProductPointsResponse>) => void
    const batteryPoints = new Promise<ApiResponse<ProductPointsResponse>>((resolve) => {
      resolveBattery = resolve
    })
    const battery = productResponse('Battery', [
      { property_id: 1, name: 'Max Power', unit: 'kW', type: 'number' },
    ])
    const station = productResponse('Station', [
      { property_id: 1, name: 'Longitude', unit: null, type: 'string' },
    ])
    vi.mocked(getProductPoints)
      .mockResolvedValueOnce(station)
      .mockReturnValueOnce(batteryPoints)
      .mockResolvedValueOnce(station)

    selectProduct('Station')
    await flushPromises()
    await propertyInput('Longitude').setValue('123')
    selectProduct('Battery')
    await flushPromises()
    expect(button('Submit').props('disabled')).toBe(true)
    selectProduct('Station')
    await flushPromises()
    resolveBattery(battery)
    await flushPromises()

    expect(wrapper.text()).not.toContain('Max Power')
    expect(propertyInput('Longitude').element.value).toBe('')
  })

  it('allows retrying a load failure and creating products with no properties', async () => {
    vi.mocked(getProductPoints)
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(productResponse('Battery', []))
    selectProduct('Battery')
    await flushPromises()
    expect(button('Submit').props('disabled')).toBe(true)
    await button('Retry').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('This product has no properties.')

    await wrapper.get('input[placeholder="Please enter instance name"]').setValue('Battery 1')
    await button('Submit').trigger('click')
    await flushPromises()
    expect(createInstance).toHaveBeenCalledWith({
      instance_name: 'Battery 1',
      product_name: 'Battery',
      properties: {},
    })
  })
})

describe('viewing and editing instance properties', () => {
  function detail(
    properties: Record<string, unknown>,
    name = 'Battery 1',
  ): ApiResponse<DeviceInstanceDetailResponse> {
    return {
      success: true,
      code: 200,
      message: '',
      data: {
        instance: { instance_id: 42, instance_name: name, product_name: 'Battery', properties },
      },
    }
  }

  beforeEach(async () => {
    vi.mocked(getProductPoints).mockResolvedValue(
      productResponse('Battery', [
        { property_id: 1, name: 'Max Power', unit: 'kW', type: 'number' },
        { property_id: 2, name: 'Serial Number', unit: null, type: 'string' },
        { property_id: 3, name: 'Capacity', unit: 'kWh', type: 'number' },
      ]),
    )
    vi.mocked(getInstanceDetail).mockResolvedValueOnce(
      detail({ 'Max Power': 0, 'Serial Number': '001' }),
    )
    await wrapper.vm.open(42)
    await flushPromises()
  })

  it('shows all template properties in Detail, including zero and unset values', () => {
    expect(getInstanceDetail).toHaveBeenCalledWith(42)
    expect(propertyInput('Max Power').element.value).toBe('0')
    expect(propertyInput('Max Power').element.readOnly).toBe(true)
    expect(propertyInput('Serial Number').element.value).toBe('001')
    expect(propertyInput('Capacity').attributes('placeholder')).toBe('—')
  })

  it('preserves a concurrent rename when saving only a property', async () => {
    await button('Edit').trigger('click')
    await propertyInput('Max Power').setValue('10')
    vi.mocked(getInstanceDetail).mockResolvedValueOnce(
      detail({ 'Max Power': 0, 'Serial Number': '001' }, 'Renamed Battery'),
    )
    vi.mocked(updateInstance).mockResolvedValueOnce(
      detail({ 'Max Power': 10, 'Serial Number': '001' }, 'Renamed Battery'),
    )
    await button('Submit').trigger('click')
    await flushPromises()

    expect(updateInstance).toHaveBeenCalledExactlyOnceWith({
      instance_id: 42,
      properties: { 'Max Power': 10, 'Serial Number': '001' },
    })
    expect(wrapper.text()).toContain('Renamed Battery')
  })

  it('cancels drafts and saves changed values against the latest saved properties', async () => {
    await button('Edit').trigger('click')
    expect(propertyInput('Max Power').element.readOnly).toBe(false)
    await propertyInput('Max Power').setValue('500')
    await button('Cancel Edit').trigger('click')
    expect(propertyInput('Max Power').element.value).toBe('0')

    await button('Edit').trigger('click')
    await propertyInput('Max Power').setValue('25.5')
    await propertyInput('Serial Number').setValue('')
    await wrapper.get('input[placeholder="Please enter instance name"]').setValue('Battery 2')
    vi.mocked(getInstanceDetail).mockResolvedValueOnce(
      detail({ 'Max Power': 0, 'Serial Number': '001', Capacity: 12 }),
    )
    vi.mocked(updateInstance).mockResolvedValueOnce(
      detail({ 'Max Power': 25.5, Capacity: 12 }, 'Battery 2'),
    )
    await button('Submit').trigger('click')
    await flushPromises()

    expect(updateInstance).toHaveBeenCalledExactlyOnceWith({
      instance_id: 42,
      instance_name: 'Battery 2',
      properties: { 'Max Power': 25.5, Capacity: 12 },
    })
    expect(propertyInput('Max Power').element.value).toBe('25.5')
    expect(propertyInput('Max Power').element.readOnly).toBe(true)
    expect(propertyInput('Serial Number').element.value).toBe('')
    expect(propertyInput('Capacity').element.value).toBe('12')
  })
})

it('requires coordinates in Edit and asks for a missing value on an existing station', async () => {
  const station = {
    instance_id: 7,
    instance_name: 'Station 1',
    product_name: 'Station',
    properties: { Longitude: '0', Latitude: null },
  }
  vi.mocked(getInstanceDetail).mockResolvedValue({
    success: true,
    code: 200,
    message: '',
    data: { instance: station },
  })
  vi.mocked(getProductPoints).mockResolvedValue(productResponse('Station', stationCoordinates))
  vi.mocked(updateInstance).mockResolvedValue({
    success: true,
    code: 200,
    message: '',
    data: { instance: { ...station, properties: { Longitude: '0', Latitude: '-12.5' } } },
  })
  await wrapper.vm.open(7)
  await flushPromises()
  expect(propertyInput('Latitude').element.value).toBe('')
  expect(wrapper.find('.instance-detail__property.is-required').exists()).toBe(false)

  await button('Edit').trigger('click')
  expect(wrapper.findAll('.instance-detail__property.is-required')).toHaveLength(2)
  expect(button('Submit').props('disabled')).toBe(true)
  await propertyInput('Latitude').setValue('-12.5')
  await propertyInput('Longitude').setValue('')
  expect(button('Submit').props('disabled')).toBe(true)
  await propertyInput('Longitude').setValue('0')
  await button('Submit').trigger('click')
  await flushPromises()

  expect(updateInstance).toHaveBeenCalledWith({
    instance_id: 7,
    properties: { Longitude: '0', Latitude: '-12.5' },
  })
})
