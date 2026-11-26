import { beforeAll, afterAll, afterEach } from 'vitest'
import { server } from './src/mocks/server'

// Vue 对「模板里用了但没 import/未全局注册」的组件只打 warn，组件静默渲染为空，测试照旧全绿。
// 此处把该类告警升级为测试失败：静态侧由 ESLint 兜底，运行时侧在此兜动态注册 / 拼写错误。
// 仅拦截这一类告警，其余 Vue 警告照常打印，避免误伤依赖警告输出的既有用例。
const UNRESOLVED_COMPONENT_WARN = 'Failed to resolve component'
const nativeConsoleWarn = console.warn.bind(console)
console.warn = (...args: unknown[]) => {
  const text = args.map(arg => String(arg)).join(' ')
  if (text.includes(UNRESOLVED_COMPONENT_WARN)) throw new Error(`[Vue] ${text}`)
  nativeConsoleWarn(...args)
}

// jsdom 无 Canvas：部分依赖库顶层会引用 CanvasRenderingContext2D，仅导入即崩。
// 全局补最小桩（仅测试环境）；需要真实 Canvas 行为的用例自行打桩覆盖
if (typeof globalThis.CanvasRenderingContext2D === 'undefined') {
  ;(globalThis as Record<string, unknown>).CanvasRenderingContext2D = class {}
}

// jsdom 未实现 matchMedia：部分模块（如 usePlatform）导入期会调用 matchMedia 注册监听，
// 全局补最小桩；需要真实判定结果的用例自行 vi.stubGlobal('matchMedia', ...) 覆盖
if (typeof window.matchMedia === 'undefined') {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia
}

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())
