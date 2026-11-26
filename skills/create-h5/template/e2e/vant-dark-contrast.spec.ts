import { expect, test } from '@playwright/test'
import { expectContrast } from './utils/contrast.js'

test('暗色模式下 Vant 组件前景与背景保持足够对比度', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('h5-theme-mode', 'dark')
  })
  await page.goto('/')

  const textCases = [
    { name: '主要标签', locator: page.locator('.van-tag--primary') },
    { name: '成功标签', locator: page.locator('.van-tag--success') },
    {
      name: '主要按钮',
      locator: page.locator('.van-button--primary:not(.van-button--plain)').first(),
    },
    {
      name: '主要朴素按钮',
      locator: page.locator('.van-button--primary.van-button--plain'),
    },
  ]

  for (const { name, locator } of textCases) {
    await expect(locator).toBeVisible()
    await expectContrast(locator, 4.5, `暗色模式${name}`)
  }

  const checkedRadioIcon = page.locator('.van-radio__icon--checked .van-icon')
  await expect(checkedRadioIcon).toBeVisible()
  await expectContrast(checkedRadioIcon, 3, '暗色模式 Radio 选中图标')
})
