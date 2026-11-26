export interface FeatureCardData {
  id: string
  icon: string
  title: string
  description: string
}

export interface DashboardStat {
  label: string
  value: string
}

export interface DashboardData {
  greeting: string
  description: string
  features: FeatureCardData[]
  stats: DashboardStat[]
}
