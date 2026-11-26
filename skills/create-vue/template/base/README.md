# Vue Project

基于 Vue 3 + Pinia + TypeScript + Vite + Tailwind CSS + SCSS 的项目骨架，内置 Vue Router、MSW、ESLint、Prettier、Vitest；UI 库与图标库按生成选项注入。

## 快速开始

```bash
npm install
npm run dev
```

访问终端输出的本地地址：仅 Web 端默认为 http://localhost:5173；双端模板启用 HTTPS，以终端输出的地址为准。

## 脚本说明

- `npm run dev`：启动开发服务器
- `npm run build`：类型检查 + 生产构建
- `npm run type-check`：TypeScript 类型检查
- `npm run test`：运行 Vitest 测试
- `npm run test:watch`：监听模式运行测试
- `npm run lint`：运行 ESLint
- `npm run lint:fix`：自动修复 ESLint 问题
- `npm run format`：Prettier 格式化

## 目录结构

- `src/app/` — 应用入口与全局路由
- `src/layouts/` — 布局组件
- `src/features/` — 按业务功能组织
- `src/shared/` — 跨功能复用的组件、组合式函数、store、类型、工具与样式
- `src/mocks/` — MSW mock

更多约定见 `AGENTS.md`；细分规范见 `.claude/rules/`，领域文档指引见 `docs/agents/domain.md`。

## 依赖说明（packages）

依赖分为两类：`dependencies`（生产依赖，随构建进入产物）与 `devDependencies`（仅开发、构建、测试阶段使用）。以下按用途分类，具体清单与版本以 `package.json` 为准。

### dependencies（生产依赖）

- **核心框架**：`vue`、`vue-router`、`pinia`
- **UI 库**：仅 Web 端固定使用 Element Plus；双端适配使用 Element Plus + Vant。骨架不预装独立图标库，可按需自行安装

### devDependencies（开发依赖）

- **构建与语言**：`vite`、`@vitejs/plugin-vue`、`typescript`、`vue-tsc`、`sass`、`tailwindcss`、`postcss`、`autoprefixer`、`@tailwindcss/container-queries` 与 `@vitejs/plugin-basic-ssl`（后两者仅双端适配项目保留）
- **代码质量**：`eslint`、`eslint-plugin-vue`、`eslint-plugin-import`、`eslint-import-resolver-typescript`、`@vue/eslint-config-typescript`、`@vue/eslint-config-prettier`、`eslint-plugin-prettier`、`prettier`
- **测试**：`vitest`、`@vue/test-utils`、`jsdom`、`msw`
- **自动导入**：`unplugin-auto-import`、`unplugin-vue-components`
- **类型与配置**：`@types/node`、`@vue/tsconfig`

### 维护提示

- 新增依赖先判断是否随生产构建打包：运行时使用进 `dependencies`，仅开发/测试使用进 `devDependencies`。
- UI 库依赖由生成脚本按端适配写入；手动增删时同步检查 `vite.config.ts` / `vitest.config.ts` 中的 resolver 与自动导入配置。
- `@tailwindcss/container-queries` 仅双端适配项目需要；移除时同步清理 `tailwind.config.ts` 中的插件注册。
- Vite 与 Vitest 当前使用精确版本，避免 npm 在可选 peer 依赖中混解析不同主版本。升级前先核对 peer 依赖，再实际执行 `npm install`。
- 升级依赖后运行 `npm run type-check`、`npm run test`、`npm run lint` 和 `npm run build` 确认兼容。
