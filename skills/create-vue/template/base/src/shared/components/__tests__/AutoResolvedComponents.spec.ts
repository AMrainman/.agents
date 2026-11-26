import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import AutoResolvedHost from './fixtures/AutoResolvedHost.vue'

describe('共享组件自动解析', () => {
  it('宿主组件无需显式导入即可渲染 ThemeToggle', () => {
    setActivePinia(createPinia())
    const wrapper = mount(AutoResolvedHost)

    expect(wrapper.find('button').exists()).toBe(true)
  })
})
