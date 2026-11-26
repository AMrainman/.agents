import { delay, http, HttpResponse } from 'msw'
import type { DashboardData } from '@/features/home/types'

const dashboard: DashboardData = {
  greeting: '移动端优先，平板端自然增强',
  description: '当前数据由 MSW 在开发环境拦截生成，无需启动后端服务。',
  features: [
    {
      id: 'responsive',
      icon: '📱',
      title: '移动优先',
      description: '手机使用单列布局，iPad 通过内容和容器断点增强。',
    },
    {
      id: 'theme',
      icon: '🌙',
      title: '三态主题',
      description: '浅色、深色、跟随系统，首屏防闪烁并持久化偏好。',
    },
    {
      id: 'quality',
      icon: '✅',
      title: '质量门禁',
      description: 'TypeScript、ESLint、Vitest 与生产构建可直接验证。',
    },
  ],
  stats: [
    { label: 'UI 组件', value: 'Vant 4' },
    { label: '样式方案', value: 'Tailwind 4' },
    { label: '接口模拟', value: 'MSW' },
  ],
}

export const handlers = [
  http.get('/api/dashboard', async () => {
    await delay(80)
    return HttpResponse.json({
      code: 0,
      message: 'ok',
      data: dashboard,
    })
  }),
]
