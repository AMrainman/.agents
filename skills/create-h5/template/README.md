# H5

基于 Vue 3 + TypeScript + Vite + Pinia + Vant + Tailwind CSS 4 + Axios + MSW + Vitest 的手机 H5 示例项目，兼顾 iPad 响应式布局。

## 环境要求

- Node.js 22.12+；推荐 Node.js 24.12+，以使用所有开发工具的最新主线。
- pnpm 12。
- 当前项目已在 Node.js 24.9.0 完成安装、测试与构建验证，不要求修改全局 Node.js。
- 依赖优先采用 npm 最新版本；TypeScript 固定为 6.0.3，因为当前 Vue ESLint / Volar peer 范围不支持 TypeScript 7；ESLint 使用 9.x，因为 `eslint-plugin-import` 当前尚未声明支持 ESLint 10。
- `lint-staged` 使用兼容当前 Node.js 的 16.x。

## 启动

```bash
pnpm install
pnpm dev
```

默认地址：http://localhost:5173 。开发环境默认启用 MSW，无需后端。

## 环境变量

```dotenv
VITE_API_BASE_URL=/api
VITE_ENABLE_MSW=true
```

- 开发环境设置 `VITE_ENABLE_MSW=false` 可关闭 MSW，请求将发送给真实 `VITE_API_BASE_URL`。
- 生产环境默认禁用 MSW。
- `VITE_*` 变量会进入客户端产物，不能存放密钥。

## 验证命令

```bash
pnpm format:check
pnpm lint
pnpm type-check
pnpm test
pnpm build
```

可选浏览器回归：

```bash
pnpm test:e2e:install
pnpm test:e2e
```

Playwright 覆盖手机和平板视口、首页数据加载、水平溢出检查及深色主题首屏恢复。

## 目录

```text
src/
├─ app/                 # 应用入口、路由、根组件
├─ features/            # 按业务功能组织页面、组件、API 和类型
├─ shared/              # 跨功能复用的组件、状态、样式、请求和工具
├─ mocks/               # MSW handlers 与浏览器 / Node 入口
└─ tests/               # 测试初始化
```

Vue、Vue Router、Pinia API 以及 shared composables / stores / utils 由 unplugin-auto-import 自动引入；Vant 和 shared 组件由 unplugin-vue-components 自动按需注册。生成的声明文件为 `src/auto-imports.d.ts` 和 `src/components.d.ts`。

## 主题与样式

- 主题模式为 `light / dark / system`，存储键为 `h5-theme-mode`。
- `html.dark` 是唯一深色标记；首屏由内联脚本设置，运行期由 Pinia store 管理。
- Tailwind 与 Vant 共用 `--app-color-*` 语义变量。
- Vant 变量通过官方建议的 `:root:root` 提高优先级。
- 保留 Tailwind Preflight；Vant 管理组件内部样式，Tailwind 主要负责页面和组件外层布局。
- 不启用 `van-theme-dark` 内置色板，不引入 UnoCSS 或全局 px 转 vw/rem 插件。

## 工程化配置

Prettier 和 ESLint 的通用规则参考 `ynw-himeeting-web`，已移除会议业务和 Element Plus 专用配置。保留未注册组件检查、Prettier 集成和 import 循环依赖检查。

项目尚未初始化 Git 仓库；初始化后如需 Git hooks，可执行 `pnpm hooks:install`。不会自动执行 Git commit 或 push。
