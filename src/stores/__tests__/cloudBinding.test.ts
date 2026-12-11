import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { DOMWrapper, flushPromises, mount } from '@vue/test-utils'
import ElementPlus, { ElMessage } from 'element-plus'
import { activateCloudLink, getCloudLink } from '@/api/cloudBinding'
import {
  getCertificateInfo,
  getMqttConfig,
  getMqttStatus,
  triggerInstSync,
  updateMqttConfig,
} from '@/api/systemConfig'
import CloudAccountBindingPanel from '@/components/cloudBinding/CloudAccountBindingPanel.vue'
import { useCloudBindingStore } from '@/stores/cloudBinding'
import type { CloudLinkConfig } from '@/types/cloudBinding'
import MqttView from '@/views/Setting/SystemConfig/MqttView.vue'

const { useUserStore } = vi.hoisted(() => ({ useUserStore: vi.fn() }))
vi.mock('@/stores/user', () => ({ useUserStore }))
vi.mock('@/api/cloudBinding', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/cloudBinding')>()),
  activateCloudLink: vi.fn(),
  getCloudLink: vi.fn(),
}))
vi.mock('@/api/systemConfig', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/systemConfig')>()),
  getCertificateInfo: vi.fn(),
  getMqttConfig: vi.fn(),
  getMqttStatus: vi.fn(),
  triggerInstSync: vi.fn(),
  updateMqttConfig: vi.fn(),
}))

const key = 'ABCD1234567890123456789WXYZ'
const activated = {
  url: 'https://cloud.example.test',
  key: 'ABCD' + '*'.repeat(19) + 'WXYZ',
  status: true,
  device_sn: '00098888',
}
const unconfigured = { url: '', key: '', status: false, device_sn: '00098888' }

describe('cloud activation state', () => {
  const user = reactive({ isLoggedIn: true, userInfo: { role: { name_en: 'Engineer' } } })
  const lookup = vi.mocked(getCloudLink)
  const register = vi.mocked(activateCloudLink)

  beforeEach(() => {
    setActivePinia(createPinia())
    user.isLoggedIn = true
    useUserStore.mockReturnValue(user)
    lookup.mockReset().mockResolvedValue(unconfigured)
    register.mockReset().mockResolvedValue(activated)
    vi.mocked(getCertificateInfo).mockReset().mockResolvedValue({
      data: {
        cert_dir: '/app/config/cert',
        files: [
          { exists: true, file: 'AmazonRootCA1.pem' },
          { exists: true, file: 'certificate.pem.crt' },
          { exists: true, file: 'private.pem.key' },
        ],
      },
    } as never)
  })

  it('validates the first activation and updates the snapshot from the single POST', async () => {
    const binding = useCloudBindingStore()
    await expect(Promise.all([binding.refresh(), binding.refresh()])).resolves.toEqual([true, true])
    await expect(binding.activate('ftp://cloud.example.test', key)).resolves.toMatchObject({
      success: false,
    })
    await expect(binding.activate(activated.url, '')).resolves.toMatchObject({
      success: false,
    })
    await expect(binding.activate(activated.url, key + ' ')).resolves.toMatchObject({
      success: false,
    })
    expect(register).not.toHaveBeenCalled()

    await expect(binding.activate(activated.url, key)).resolves.toEqual({
      success: true,
    })
    expect(register).toHaveBeenCalledExactlyOnceWith({
      url: activated.url,
      key,
    })
    expect(binding.config).toEqual(activated)
    expect(lookup).toHaveBeenCalledTimes(1)
  })

  it('activates from the existing Cloud Link card and displays the returned device SN', async () => {
    const wrapper = mount(CloudAccountBindingPanel, {
      attachTo: document.body,
      props: { layout: 'sidebar' },
      global: { plugins: [ElementPlus] },
    })
    try {
      await flushPromises()
      expect(wrapper.text()).toContain('Not activated')
      expect(wrapper.text()).toContain('Activate this device before syncing to the cloud.')
      await wrapper.get('button.cloud-binding__configure-btn').trigger('click')
      await flushPromises()
      const overlay = document.querySelector('.cloud-binding-modal-overlay')
      expect(overlay).not.toBeNull()
      expect(wrapper.element.contains(overlay)).toBe(false)
      const dialog = new DOMWrapper(overlay!).get('[role="dialog"]')
      await dialog.get('input[placeholder="http:// or https://"]').setValue(activated.url)
      await dialog.get('input[placeholder="Enter the activation key"]').setValue(key)
      const submit = dialog.findAll('button').find((button) => button.text() === 'Activate')
      expect(submit).toBeDefined()
      await submit!.trigger('click')
      await flushPromises()
      expect(register).toHaveBeenCalledExactlyOnceWith({ url: activated.url, key })
      expect(wrapper.get('[role="status"]').text()).toBe('Activated')
      const fields = wrapper.findAll('dd').map((field) => field.text())
      expect(fields).toEqual(['Activated', '00098888', activated.url, activated.key])
      expect(wrapper.findAll('.cloud-binding__clamped-value').map((value) => value.text())).toEqual(
        [activated.url, activated.key],
      )
      expect(wrapper.findAll('dd[title]').map((field) => field.attributes('title'))).toEqual([
        activated.url,
        activated.key,
      ])
      expect(wrapper.text()).not.toContain(key)
    } finally {
      wrapper.unmount()
    }
  })

  it.each(['unavailable', 'activated'] as const)(
    'keeps the %s gateway details on the card instead of repeating them in the dialog',
    async (state) => {
      if (state === 'activated') lookup.mockResolvedValue(activated)
      else lookup.mockRejectedValue({ response: { status: 404 } })
      const wrapper = mount(CloudAccountBindingPanel, {
        attachTo: document.body,
        props: { layout: 'sidebar' },
        global: { plugins: [ElementPlus] },
      })
      try {
        await flushPromises()
        const status = wrapper.get('[role="status"]').text()
        const notice = 'Activation is unavailable on this gateway. Check its software version.'
        expect(status).toBe(state === 'activated' ? 'Activated' : 'Status unavailable')
        expect(wrapper.text()).toContain(state === 'activated' ? activated.device_sn : notice)
        await wrapper.get('button.cloud-binding__configure-btn').trigger('click')
        await flushPromises()
        const overlay = document.querySelector('.cloud-binding-modal-overlay')
        const dialog = new DOMWrapper(overlay!).get('[role="dialog"]')
        expect(dialog.text()).not.toContain(notice)
        expect(dialog.text()).not.toContain(activated.device_sn)
        expect(dialog.text()).not.toContain('Leave the key blank')
        expect(dialog.text()).not.toContain('Retry status check')
        expect(lookup).toHaveBeenCalledTimes(state === 'unavailable' ? 2 : 1)
      } finally {
        wrapper.unmount()
      }
    },
  )

  it('shows each sync request result independently of activation and the displayed MQTT status', async () => {
    const success = { code: 200, success: true, message: 'success' }
    vi.mocked(getMqttConfig).mockResolvedValue({ ...success, data: {} })
    vi.mocked(getMqttStatus).mockResolvedValue({
      ...success,
      data: { connected: false, product_sn: 'TEST-PRODUCT-SN' },
    })
    const sync = vi.mocked(triggerInstSync)
    sync.mockRejectedValueOnce({
      response: { status: 409, data: { message: 'Activate the device before synchronizing.' } },
    })
    sync.mockResolvedValueOnce({
      code: 200,
      success: true,
      message: 'inst-sync-reply published',
      data: { msgId: '1795065834421' },
    })

    const warningToast = vi.spyOn(ElMessage, 'warning')
    const successToast = vi.spyOn(ElMessage, 'success')
    const wrapper = mount(MqttView, {
      global: {
        plugins: [ElementPlus],
        directives: { permission: () => {} },
        stubs: { LightCollapseCard: true },
      },
    })
    try {
      await flushPromises()
      const transport = wrapper.get('.system-mqtt__status-card')
      expect(transport.text()).not.toContain('Product SN')
      expect(transport.text()).not.toContain('TEST-PRODUCT-SN')
      expect(wrapper.findAll('.cloud-link-card-actions')).toHaveLength(2)
      const send = wrapper.get('.cloud-binding__footer-actions .system-mqtt__sync-btn')
      expect(send.text()).toBe('Sync to Cloud')
      await send.trigger('click')
      await flushPromises()
      expect(warningToast).toHaveBeenCalledExactlyOnceWith(
        'Activate the device before synchronizing.',
      )
      await send.trigger('click')
      await flushPromises()
      expect(successToast).toHaveBeenCalledWith(
        'Device sync message sent. Message ID: 1795065834421',
      )
      expect(wrapper.get('.cloud-binding__fields [role="status"]').text()).toBe('Not activated')
      expect(register).not.toHaveBeenCalled()
      expect(sync).toHaveBeenCalledTimes(2)
    } finally {
      wrapper.unmount()
      warningToast.mockRestore()
      successToast.mockRestore()
    }
  })

  it.each(['', activated.key])(
    'omits a reused key and keeps the original binding after a rejected change',
    async (value) => {
      lookup.mockResolvedValue(activated)
      const binding = useCloudBindingStore()
      await binding.refresh()
      const message = 'Device activation failed: Activation code is disabled'
      register.mockRejectedValueOnce({
        response: { status: 502, data: { error: { message } } },
      })
      await expect(binding.activate('http://another.example.test', value)).resolves.toEqual({
        success: false,
        message,
      })
      expect(register).toHaveBeenCalledExactlyOnceWith({
        url: 'http://another.example.test',
      })
      expect(binding.config).toEqual(activated)
      expect(binding.activating).toBe(false)
      expect(lookup).toHaveBeenCalledTimes(1)
    },
  )

  it('blocks apply and lists the missing TLS files when TLS is enabled', async () => {
    const success = { code: 200, success: true, message: 'success' }
    vi.mocked(getMqttConfig).mockResolvedValue({
      ...success,
      data: { broker_host: 'broker.example.test', ssl_enabled: true },
    })
    vi.mocked(getMqttStatus).mockResolvedValue({ ...success, data: { connected: false } })
    vi.mocked(getCertificateInfo).mockResolvedValue({
      data: {
        cert_dir: '/app/config/cert',
        files: [
          { exists: true, file: 'AmazonRootCA1.pem' },
          { exists: false, file: 'certificate.pem.crt' },
          { exists: false, file: 'private.pem.key' },
        ],
      },
    } as never)
    const update = vi.mocked(updateMqttConfig)
    update.mockResolvedValue(success as never)

    const wrapper = mount(MqttView, {
      global: {
        plugins: [ElementPlus],
        directives: { permission: () => {} },
        stubs: { LightCollapseCard: { template: '<div><slot /></div>' } },
      },
    })
    try {
      await flushPromises()
      const tlsGroup = wrapper.get('.system-mqtt__certificates')
      expect(tlsGroup.text()).toContain('CA Cert')
      expect(tlsGroup.text()).toContain('Installed')
      expect(tlsGroup.text()).toContain('Missing')

      const apply = wrapper.findAll('button').find((button) => button.text() === 'Apply')
      await apply!.trigger('click')
      await flushPromises()

      expect(wrapper.get('.system-mqtt__certificate-error').text()).toBe(
        'Upload the missing TLS files: Client Cert, Client Key.',
      )
      expect(update).not.toHaveBeenCalled()
    } finally {
      wrapper.unmount()
    }
  })

  it('rejects a second activation while the first is pending and discards the result on logout', async () => {
    lookup.mockResolvedValue(activated)
    const binding = useCloudBindingStore()
    await binding.refresh()
    let finish!: (value: CloudLinkConfig) => void
    register.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve
      }),
    )
    const pending = binding.activate(activated.url, '')
    expect(binding.activating).toBe(true)
    await expect(binding.activate(activated.url, key)).resolves.toEqual({
      success: false,
    })
    expect(register).toHaveBeenCalledExactlyOnceWith({})
    user.isLoggedIn = false
    finish(activated)
    await expect(pending).resolves.toEqual({ success: false })
    expect(binding.config).toBeNull()
    expect(binding.activating).toBe(false)
  })
})
