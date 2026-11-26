<script setup lang="ts">
import type { ThemeMode } from '@/shared/stores/theme'

const themeStore = useThemeStore()
const mode = computed<ThemeMode>({
  get: () => themeStore.mode,
  set: value => themeStore.setTheme(value),
})

const options: Array<{ label: string; value: ThemeMode }> = [
  { label: '浅色', value: 'light' },
  { label: '深色', value: 'dark' },
  { label: '跟随系统', value: 'system' },
]
</script>

<template>
  <div aria-label="主题模式">
    <VanRadioGroup v-model="mode" direction="horizontal" class="gap-2 text-xs">
      <VanRadio v-for="option in options" :key="option.value" :name="option.value">
        {{ option.label }}
      </VanRadio>
    </VanRadioGroup>
  </div>
</template>
