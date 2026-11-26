import { request } from '@/shared/api/http'
import type { DashboardData } from '../types'

export function getDashboard() {
  return request<DashboardData>({
    url: '/dashboard',
    method: 'GET',
  })
}
