<script setup lang="ts">
import { showSuccessToast } from 'vant'
import 'vant/es/toast/style'
import { getDashboard } from '../api/home'
import FeatureCard from '../components/FeatureCard.vue'
import type { DashboardData } from '../types'

const dashboard = ref<DashboardData | null>(null)
const loading = ref(false)
const errorMessage = ref('')
const isMockEnabled = import.meta.env.DEV && import.meta.env.VITE_ENABLE_MSW !== 'false'

async function loadDashboard() {
  loading.value = true
  errorMessage.value = ''
  try {
    dashboard.value = await getDashboard()
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : '加载失败，请稍后重试'
  } finally {
    loading.value = false
  }
}

function showWelcome() {
  showSuccessToast('H5 已准备就绪')
}

onMounted(loadDashboard)
</script>

<template>
  <div class="space-y-6">
    <section class="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div>
        <div class="mb-3 flex flex-wrap items-center gap-2">
          <VanTag type="primary">Vue 3 + Vite</VanTag>
          <VanTag v-if="isMockEnabled" type="success">MSW 模拟数据</VanTag>
        </div>
        <h1 class="text-2xl font-bold leading-tight md:text-3xl">可验证的 H5 技术模板</h1>
        <p class="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground md:text-base">
          集成 Pinia、Vant、Tailwind CSS、Axios、MSW 与 Vitest，面向手机 H5，并兼顾 iPad。
        </p>
      </div>
      <div class="flex shrink-0 gap-3">
        <VanButton type="primary" size="small" :loading="loading" @click="loadDashboard">刷新</VanButton>
        <VanButton plain type="primary" size="small" @click="showWelcome">提示</VanButton>
      </div>
    </section>

    <div v-if="loading && !dashboard" class="grid min-h-48 place-items-center rounded-2xl bg-surface">
      <VanLoading size="28px">加载中...</VanLoading>
    </div>

    <div v-else-if="errorMessage && !dashboard" class="rounded-2xl border border-border bg-surface p-6 text-center">
      <p class="text-sm text-muted-foreground">{{ errorMessage }}</p>
      <div class="mt-4">
        <VanButton type="primary" size="small" @click="loadDashboard">重新加载</VanButton>
      </div>
    </div>

    <template v-if="dashboard">
      <section class="@container rounded-2xl bg-primary p-5 text-primary-foreground md:p-6">
        <h2 class="text-xl font-semibold">{{ dashboard.greeting }}</h2>
        <p class="mt-2 text-sm leading-6 opacity-85">{{ dashboard.description }}</p>
        <dl class="mt-5 grid gap-3 @md:grid-cols-3">
          <div v-for="stat in dashboard.stats" :key="stat.label" class="rounded-xl bg-background/15 p-3">
            <dt class="text-xs opacity-80">{{ stat.label }}</dt>
            <dd class="mt-1 font-semibold">{{ stat.value }}</dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="feature-title">
        <div class="mb-4 flex items-center justify-between">
          <h2 id="feature-title" class="text-lg font-semibold">已集成的能力</h2>
          <span class="text-xs text-muted-foreground">手机单列 · iPad 多列</span>
        </div>
        <div class="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <FeatureCard v-for="feature in dashboard.features" :key="feature.id" :feature="feature" />
        </div>
      </section>
    </template>
  </div>
</template>
