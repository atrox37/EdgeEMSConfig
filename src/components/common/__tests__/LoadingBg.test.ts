import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import LoadingBg from '../LoadingBg.vue'

describe('LoadingBg', () => {
  it('keeps the slotted subtree mounted while loading', async () => {
    const DraftChild = defineComponent({
      name: 'DraftChild',
      setup() {
        const localState = ref('draft')
        return () => h('div', { class: 'child' }, localState.value)
      },
    })

    const loading = ref(true)
    const wrapper = mount(
      defineComponent({
        setup() {
          return () =>
            h(
              LoadingBg,
              { loading: loading.value },
              {
                default: () => h(DraftChild),
              },
            )
        },
      }),
    )

    // 加载中：遮罩可见，但子组件仍然挂载（编辑态不会被清空）
    expect(wrapper.find('.loading-bg__mask').exists()).toBe(true)
    expect(wrapper.find('.child').exists()).toBe(true)

    loading.value = false
    await nextTick()

    expect(wrapper.find('.loading-bg__mask').exists()).toBe(false)
    expect(wrapper.find('.child').exists()).toBe(true)
  })

  it('does not unmount children across loading toggles', async () => {
    const mounted = vi.fn()
    const unmounted = vi.fn()

    const Child = defineComponent({
      name: 'TrackedChild',
      setup() {
        return () => h('div', { class: 'tracked' })
      },
      mounted,
      unmounted,
    })

    const loading = ref(false)
    const wrapper = mount(
      defineComponent({
        setup() {
          return () =>
            h(
              LoadingBg,
              { loading: loading.value },
              {
                default: () => h(Child),
              },
            )
        },
      }),
    )

    expect(mounted).toHaveBeenCalledTimes(1)

    loading.value = true
    await nextTick()
    loading.value = false
    await nextTick()

    // 加载/结束的切换不能卸载再重挂子组件
    expect(unmounted).not.toHaveBeenCalled()
    expect(mounted).toHaveBeenCalledTimes(1)
    expect(wrapper.find('.tracked').exists()).toBe(true)
  })

  it('renders as a standalone overlay when no slot is provided', async () => {
    const wrapper = mount(LoadingBg, { props: { loading: true } })

    expect(wrapper.classes()).toContain('loading-bg--standalone')
    expect(wrapper.find('.loading-bg__mask').exists()).toBe(true)
    expect(wrapper.text()).toContain('Loading......')
  })

  it('shows a custom loading text', async () => {
    const wrapper = mount(LoadingBg, { props: { loading: true, text: 'Loading points...' } })
    expect(wrapper.text()).toContain('Loading points...')
  })
})
