import { computed, readonly, ref } from 'vue'

export type Platform = 'desktop' | 'mobile'

// 宽度阈值：低于它一律移动端（手机竖屏、窄分屏）
const WIDTH_BREAKPOINT = 768
// 高度阈值：手机横屏 CSS 高度通常 360~430，平板/电脑多在 700 以上；
// 宽度达标但高度不足的是「手机横屏」，保持移动端形态
const HEIGHT_BREAKPOINT = 500
const POINTER_FINE_QUERY = '(pointer: fine)'

function getPlatform(): Platform {
  if (typeof window === 'undefined') return 'desktop'
  const forced = import.meta.env.VITE_PLATFORM as string | undefined
  if (forced === 'desktop' || forced === 'mobile') return forced
  if (window.innerWidth < WIDTH_BREAKPOINT) return 'mobile'
  if (window.innerHeight >= HEIGHT_BREAKPOINT) return 'desktop'
  // 高度受限的矮宽视口：主输入为精准指针（鼠标/触控板）才是真桌面，否则按手机横屏处理
  return typeof window.matchMedia === 'function' && window.matchMedia(POINTER_FINE_QUERY).matches ? 'desktop' : 'mobile'
}

// 模块级单例：全局共享同一份平台状态，避免重复注册监听
const platform = ref<Platform>(getPlatform())

let disposeWatch: (() => void) | null = null

function watchPlatform(): void {
  if (typeof window === 'undefined' || disposeWatch) return
  const recompute = () => {
    platform.value = getPlatform()
  }
  const teardowns: Array<() => void> = []
  window.addEventListener('resize', recompute)
  // resize 覆盖宽/高变化；外接/拔掉鼠标只变 pointer 不触发 resize，需单独监听
  teardowns.push(() => window.removeEventListener('resize', recompute))
  // jsdom 等环境可能未实现 matchMedia：跳过 pointer 监听，避免访问不存在对象
  if (typeof window.matchMedia === 'function') {
    const mql = window.matchMedia(POINTER_FINE_QUERY)
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', recompute)
      teardowns.push(() => mql.removeEventListener('change', recompute))
    }
  }
  disposeWatch = () => {
    for (const teardown of teardowns) teardown()
    disposeWatch = null
  }
}

watchPlatform()

/**
 * 移除模块注册的 resize / pointer change 监听。
 * 仅测试等需要重复初始化本模块的场景使用；常规应用生命周期内无需调用。
 */
export function disposePlatformWatch(): void {
  disposeWatch?.()
}

export function usePlatform() {
  const isDesktop = computed(() => platform.value === 'desktop')
  const isMobile = computed(() => platform.value === 'mobile')

  return {
    platform: readonly(platform),
    isDesktop,
    isMobile,
  }
}
