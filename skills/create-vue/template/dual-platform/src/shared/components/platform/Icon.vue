<script setup lang="ts">
/**
 * 跨端基础图标：统一封装 Element Plus 与 Vant 两套图标体系。
 * - 通用图标：默认插槽传入已安装的 Vue 图标组件（由 el-icon 渲染）
 * - 移动端语义图标（如返回箭头）：通过 name 传入 Vant 字体图标名（由 van-icon 渲染）
 *
 * 尺寸规则与 el-icon 一致：
 * - 传 size：数值按 px、字符串按 CSS 长度，两套图标表现相同
 * - 不传 size：跟随继承的 font-size（text-* 或容器断点均可控制）
 */
defineProps<{
  /** Vant 字体图标名（如 arrow-left）；传入时走 van-icon 渲染 */
  name?: string
  /** 图标尺寸（数值按 px，或任意 CSS 长度）；不传时跟随 font-size */
  size?: number | string
  /** 图标颜色 */
  color?: string
}>()
</script>

<template>
  <VanIcon v-if="name" :name="name" :size="size" :color="color" />
  <ElIcon v-else :size="size" :color="color">
    <slot />
  </ElIcon>
</template>
