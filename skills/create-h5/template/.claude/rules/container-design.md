---
description: 页面视口断点与可复用组件容器查询的使用边界
globs: src/**/*.vue
---

# 响应式布局

## 按布局归属选择断点

- `src/app/` 和 `features/<feature>/pages/` 中的整体栅格、页面最大宽度、页面级导航等骨架布局，可以使用 `md:`、`lg:` 等视口断点。
- `shared/components/` 和 `features/<feature>/components/` 中的可复用组件，如果内部布局需要随可用宽度变化，优先使用容器查询，避免组件依赖整个视口宽度。
- 不随宽度改变布局的组件无需添加响应式容器。

## 容器查询

需要容器查询时，在外层声明 `@container`，内部使用 `@md:` 等容器变体：

```vue
<template>
  <section class="@container">
    <div class="grid gap-4 @md:grid-cols-2">
      <!-- 组件内容 -->
    </div>
  </section>
</template>
```

- 使用 Tailwind CSS 默认容器断点，不另建一套业务断点名称。
- 只有实际使用容器变体时才添加 `@container`，不为每个组件机械添加。
- 响应式样式冲突时，调整容器归属或布局结构，不使用 `!important` 强行覆盖。

## 迁移与验证

- 存量视口断点不批量改写；修改相关组件的响应式行为时，再按本规则逐步收敛。
- 本规则不引入会议室横屏状态、平台判断或自定义设备阈值。
- 手机或平板布局行为发生变化时，运行相关 Playwright 测试，覆盖实际受影响的视口。
