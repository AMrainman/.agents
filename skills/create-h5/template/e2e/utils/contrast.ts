import { expect, type Locator } from '@playwright/test'

export async function expectContrast(locator: Locator, minimum: number, description: string) {
  const contrast = await locator.evaluate(targetElement => {
    type Color = { r: number; g: number; b: number; a: number }

    function parseColor(value: string): Color {
      const channels = value.match(/[\d.]+/g)?.map(Number)
      if (!channels || channels.length < 3) {
        throw new Error(`无法解析颜色：${value}`)
      }

      return {
        r: channels[0],
        g: channels[1],
        b: channels[2],
        a: channels[3] ?? 1,
      }
    }

    function compositeOver(source: Color, destination: Color): Color {
      const alpha = source.a + destination.a * (1 - source.a)
      return {
        r: (source.r * source.a + destination.r * destination.a * (1 - source.a)) / alpha,
        g: (source.g * source.a + destination.g * destination.a * (1 - source.a)) / alpha,
        b: (source.b * source.a + destination.b * destination.a * (1 - source.a)) / alpha,
        a: alpha,
      }
    }

    function luminance(color: Color) {
      const channels = [color.r, color.g, color.b].map(channel => {
        const value = channel / 255
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
      })
      return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
    }

    const textColor = window.getComputedStyle(targetElement).color
    const backgroundLayers: Color[] = []
    let element: Element | null = targetElement

    while (element) {
      backgroundLayers.unshift(parseColor(window.getComputedStyle(element).backgroundColor))
      element = element.parentElement
    }

    let background: Color = { r: 255, g: 255, b: 255, a: 1 }
    for (const layer of backgroundLayers) {
      background = compositeOver(layer, background)
    }

    const foreground = compositeOver(parseColor(textColor), background)
    const foregroundLuminance = luminance(foreground)
    const backgroundLuminance = luminance(background)
    const ratio =
      (Math.max(foregroundLuminance, backgroundLuminance) + 0.05) /
      (Math.min(foregroundLuminance, backgroundLuminance) + 0.05)

    return {
      ratio,
      textColor,
      backgroundColor: `rgb(${Math.round(background.r)}, ${Math.round(background.g)}, ${Math.round(background.b)})`,
    }
  })

  expect(
    contrast.ratio,
    `${description}：文字 ${contrast.textColor}，合成背景 ${contrast.backgroundColor}，对比度 ${contrast.ratio.toFixed(2)}:1`
  ).toBeGreaterThanOrEqual(minimum)
}
