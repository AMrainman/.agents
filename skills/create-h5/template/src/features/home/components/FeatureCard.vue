<script setup lang="ts">
import type { FeatureCardData } from '../types'

defineProps<{
  feature: FeatureCardData
}>()
</script>

<template>
  <article class="@container rounded-2xl border border-border bg-surface p-5 shadow-sm">
    <div class="@md:flex @md:items-start @md:gap-4">
      <span class="mb-3 block text-3xl @md:mb-0" aria-hidden="true">{{ feature.icon }}</span>
      <div>
        <h3 class="text-base font-semibold">{{ feature.title }}</h3>
        <p class="mt-2 text-sm leading-6 text-muted-foreground">{{ feature.description }}</p>
      </div>
    </div>
  </article>
</template>
