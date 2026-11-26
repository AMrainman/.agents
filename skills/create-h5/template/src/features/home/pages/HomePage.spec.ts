import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import HomePage from './HomePage.vue'

describe('HomePage', () => {
  it('通过 MSW 加载并渲染仪表盘', async () => {
    const wrapper = mount(HomePage)
    await flushPromises()

    await vi.waitFor(() => {
      expect(wrapper.text()).toContain('移动端优先，平板端自然增强')
    })
    expect(wrapper.text()).toContain('移动优先')
    expect(wrapper.text()).toContain('三态主题')
    expect(wrapper.text()).toContain('质量门禁')
    wrapper.unmount()
  })
})
