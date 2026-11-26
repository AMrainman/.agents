---
description: 图标统一使用图标库，禁止内联自绘 SVG。
globs: ["src/**/*.{vue,tsx,jsx}"]
---

# 图标使用规范

## 核心原则

图标一律来自图标库，禁止在模板中内联 `<svg>` 自绘图标。

## 图标来源

- 骨架不预装独立图标库；需要图标时，按需安装**一个**图标库并统一使用，不要多库混用。
- 仅 Web 端项目按所选图标库的官方用法引入。
- 双端适配项目的通用图标通过跨端基础图标 `<Icon>`（`src/shared/components/platform/Icon.vue`）的默认插槽传入，由 `<ElIcon>` 统一处理尺寸与颜色。
- 双端适配项目的移动端语义图标（如返回箭头）可使用 Vant 字体图标，经 `<Icon name="arrow-left" />` 传入。
- 需要跨端的基础图标，封装到 `src/shared/components/platform/` 基础组件内统一处理，业务代码不直接混用两端图标体系。

## 规则指南

### 1. 组件必须显式暴露

图标组件（以及任何非全局注册组件）在模板中使用时必须 `import`。漏写 import 时 Vue 会打 `Failed to resolve component` warn，图标静默渲染为空；模板的 ESLint 与 Vitest 护栏会将此类问题升级为失败。

### 2. 尺寸规范

- 图标尺寸优先通过组件的 `size` prop 控制（数值按 px，字符串按 CSS 长度）。
- 不传 `size` 时跟随继承的 `font-size`，可用 `text-*` 或容器断点（`@sm:` 等）自适应。
- 禁止用全局 CSS 覆盖图标库的内部样式类（如 `.el-icon`）的 `font-size`，会破坏尺寸机制，图标被钉死在固定值。

### 3. 禁止事项

- 禁止在 `.vue` 模板中手写 `<svg>` 标签绘制图标。
- 选定图标方案后，不得再引入第二套图标库或图标字体混用。

### 4. 例外

- 图标库确实没有对应图标时（如特殊业务图形），允许使用图片资源（`src/**/assets`），并在代码注释中说明原因。
- `src/shared/components/ThemeToggle.vue` 为骨架自带基础组件，其内联 SVG 属豁免；新写业务代码不得效仿。
