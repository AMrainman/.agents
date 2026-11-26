import { expect, test } from '@playwright/test'
import { expectContrast } from './utils/contrast.js'

for (const theme of ['light', 'dark'] as const) {
  const themeName = theme === 'light' ? '亮色' : '暗色'

  test(`${themeName}模式下 Toast 文字对比度至少为 4.5:1`, async ({ page }) => {
    await page.addInitScript(themeMode => {
      localStorage.setItem('h5-theme-mode', themeMode)
    }, theme)

    await page.goto('/')
    await page.getByRole('button', { name: '提示', exact: true }).click()

    const toast = page.locator('.van-toast')
    const toastText = toast.locator('.van-toast__text')
    await expect(toast).toBeVisible()
    await expect(toast).toHaveCSS('opacity', '1')
    await expect(toastText).toHaveText('H5 已准备就绪')
    await expectContrast(toastText, 4.5, `${themeName}模式 Toast 文字`)
  })
}
