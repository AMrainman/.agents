export type ThemeMode = 'light' | 'dark' | 'system'
export type ResolvedTheme = Exclude<ThemeMode, 'system'>

const STORAGE_KEY = 'h5-theme-mode'
const DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)'

function isThemeMode(value: string | null): value is ThemeMode {
  return value === 'light' || value === 'dark' || value === 'system'
}

export const useThemeStore = defineStore('theme', () => {
  const mode = ref<ThemeMode>('system')
  const resolvedTheme = ref<ResolvedTheme>('light')
  let mediaQuery: MediaQueryList | undefined

  function applyTheme() {
    const dark = mode.value === 'dark' || (mode.value === 'system' && window.matchMedia(DARK_MEDIA_QUERY).matches)
    resolvedTheme.value = dark ? 'dark' : 'light'
    document.documentElement.classList.toggle('dark', dark)
    document.documentElement.style.colorScheme = resolvedTheme.value
  }

  function handleSystemChange() {
    if (mode.value === 'system') applyTheme()
  }

  function initTheme() {
    mediaQuery?.removeEventListener('change', handleSystemChange)
    mediaQuery = window.matchMedia(DARK_MEDIA_QUERY)
    mediaQuery.addEventListener('change', handleSystemChange)

    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      mode.value = isThemeMode(saved) ? saved : 'system'
    } catch {
      mode.value = 'system'
    }
    applyTheme()
  }

  function setTheme(nextMode: ThemeMode) {
    mode.value = nextMode
    try {
      localStorage.setItem(STORAGE_KEY, nextMode)
    } catch {
      // 隐私模式下主题仍可切换，只是不持久化。
    }
    applyTheme()
  }

  return {
    mode,
    resolvedTheme: readonly(resolvedTheme),
    initTheme,
    setTheme,
  }
})
