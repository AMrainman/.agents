import { afterEach, describe, expect, it, vi } from 'vitest'

type FakeMql = {
  matches: boolean
  addEventListener: (type: string, cb: () => void) => void
  removeEventListener: (type: string, cb: () => void) => void
}

// 捕获 pointer 监听，用于模拟外接/拔掉鼠标（pointer 变化不触发 resize）
let pointerChangeListeners: Array<() => void> = []
let pointerFine = true

const matchMediaMock = vi.fn((query: string): FakeMql => ({
  matches: query === '(pointer: fine)' ? pointerFine : false,
  addEventListener: (type, cb) => {
    if (type === 'change' && query === '(pointer: fine)') {
      pointerChangeListeners.push(cb)
    }
  },
  removeEventListener: (type, cb) => {
    if (type === 'change' && query === '(pointer: fine)') {
      pointerChangeListeners = pointerChangeListeners.filter(listener => listener !== cb)
    }
  },
}))

// usePlatform 是模块级单例，模块导入时即完成首次判定并注册监听；
// 每个用例 resetModules 后动态导入，保证拿到按当前桩值初始化的新单例
let loadedModule: typeof import('../usePlatform') | null = null

async function loadUsePlatform(viewport?: { width: number; height: number; pointerFine?: boolean }) {
  vi.resetModules()
  pointerChangeListeners = []
  pointerFine = viewport?.pointerFine ?? true
  if (viewport) {
    vi.stubGlobal('innerWidth', viewport.width)
    vi.stubGlobal('innerHeight', viewport.height)
    vi.stubGlobal('matchMedia', matchMediaMock)
  }
  loadedModule = await import('../usePlatform')
  return loadedModule.usePlatform()
}

afterEach(() => {
  // 清理当前模块实例注册的监听器：window 上的监听不会随 resetModules 消失，不清会跨用例泄漏
  loadedModule?.disposePlatformWatch()
  loadedModule = null
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('usePlatform 平台判定', () => {
  it('手机竖屏 390×844 → mobile', async () => {
    const { isDesktop, isMobile } = await loadUsePlatform({ width: 390, height: 844 })
    expect(isMobile.value).toBe(true)
    expect(isDesktop.value).toBe(false)
  })

  it('手机横屏 844×390（触屏）→ mobile：宽度达标但高度不足，不误判为桌面', async () => {
    const { isDesktop } = await loadUsePlatform({ width: 844, height: 390, pointerFine: false })
    expect(isDesktop.value).toBe(false)
  })

  it('手机横屏 844×390 外接鼠标 → desktop：(pointer: fine) 兜底', async () => {
    const { isDesktop, isMobile } = await loadUsePlatform({ width: 844, height: 390, pointerFine: true })
    expect(isDesktop.value).toBe(true)
    expect(isMobile.value).toBe(false)
  })

  it('桌面 1440×900 → desktop', async () => {
    const { platform, isDesktop, isMobile } = await loadUsePlatform({ width: 1440, height: 900 })
    expect(platform.value).toBe('desktop')
    expect(isDesktop.value).toBe(true)
    expect(isMobile.value).toBe(false)
  })

  it('矮桌面窗口 1200×400（鼠标）→ desktop：高度不足但精准指针兜底', async () => {
    const { isDesktop } = await loadUsePlatform({ width: 1200, height: 400, pointerFine: true })
    expect(isDesktop.value).toBe(true)
  })

  it('resize 时按新视口重算', async () => {
    const { platform } = await loadUsePlatform({ width: 844, height: 390, pointerFine: false })
    expect(platform.value).toBe('mobile')
    vi.stubGlobal('innerHeight', 700)
    window.dispatchEvent(new Event('resize'))
    expect(platform.value).toBe('desktop')
  })

  it('外接鼠标（pointer change）实时重算，无需 resize', async () => {
    const { platform } = await loadUsePlatform({ width: 844, height: 390, pointerFine: false })
    expect(platform.value).toBe('mobile')
    pointerFine = true
    pointerChangeListeners.forEach(cb => cb())
    expect(platform.value).toBe('desktop')
  })

  it('disposePlatformWatch 后监听被移除，平台状态不再更新', async () => {
    const { platform } = await loadUsePlatform({ width: 844, height: 390, pointerFine: false })
    expect(platform.value).toBe('mobile')

    loadedModule?.disposePlatformWatch()

    vi.stubGlobal('innerHeight', 700)
    window.dispatchEvent(new Event('resize'))
    pointerFine = true
    pointerChangeListeners.forEach(cb => cb())
    expect(platform.value).toBe('mobile')
  })

  it('VITE_PLATFORM 强制覆盖优先于视口判定', async () => {
    vi.stubEnv('VITE_PLATFORM', 'mobile')
    const { isDesktop } = await loadUsePlatform({ width: 1440, height: 900 })
    expect(isDesktop.value).toBe(false)
  })

  it('未打桩的 jsdom 默认视口 1024×768 → desktop', async () => {
    const { isDesktop, isMobile } = await loadUsePlatform()
    expect(isDesktop.value).toBe(true)
    expect(isMobile.value).toBe(false)
  })
})
