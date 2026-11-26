import { expect, test } from '@playwright/test'

test('首页加载模拟数据且没有水平溢出', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: '可验证的 H5 技术模板' })).toBeVisible()
  await expect(page.getByText('移动端优先，平板端自然增强')).toBeVisible()

  const hasHorizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth
  )
  expect(hasHorizontalOverflow).toBe(false)
})

test('首屏读取持久化深色主题', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('h5-theme-mode', 'dark')
  })
  await page.goto('/')
  await expect(page.locator('html')).toHaveClass(/dark/)
})
