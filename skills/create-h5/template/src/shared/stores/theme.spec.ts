import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useThemeStore } from './theme'

describe('theme store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('默认跟随系统并可持久化手动偏好', () => {
    const store = useThemeStore()
    store.initTheme()

    expect(store.mode).toBe('system')
    store.setTheme('dark')
    expect(store.mode).toBe('dark')
    expect(store.resolvedTheme).toBe('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(localStorage.getItem('h5-theme-mode')).toBe('dark')
  })

  it('非法存储值回退到 system', () => {
    localStorage.setItem('h5-theme-mode', 'invalid')
    const store = useThemeStore()
    store.initTheme()

    expect(store.mode).toBe('system')
  })

  it('仅在 system 模式响应系统主题变化并支持重复初始化', () => {
    const listeners = new Set<(event: MediaQueryListEvent) => void>()
    const mediaQuery = {
      matches: false,
      media: '(prefers-color-scheme: dark)',
      addEventListener: vi.fn((_type: string, listener: (event: MediaQueryListEvent) => void) => {
        listeners.add(listener)
      }),
      removeEventListener: vi.fn((_type: string, listener: (event: MediaQueryListEvent) => void) => {
        listeners.delete(listener)
      }),
    }
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => mediaQuery)
    )

    const store = useThemeStore()
    store.initTheme()
    store.initTheme()
    expect(listeners.size).toBe(1)

    mediaQuery.matches = true
    listeners.forEach(listener => listener({ matches: true } as MediaQueryListEvent))
    expect(store.resolvedTheme).toBe('dark')

    store.setTheme('light')
    listeners.forEach(listener => listener({ matches: true } as MediaQueryListEvent))
    expect(store.resolvedTheme).toBe('light')
  })
})
