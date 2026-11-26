# H5 项目约定

## 项目概览

这是基于 Vue 3、TypeScript、Vite、Pinia、Vant、Tailwind CSS 4、Axios、MSW、Vitest 和 Playwright 的单端 H5 项目，以手机布局为主，兼顾 iPad 响应式布局。项目不使用 Element Plus 或双端 UI 桥接层。

## 修改 `src` 前的规则索引

按任务阅读对应规则，无需每次加载全部规则：

| 任务                                       | 必读规则                             |
| ------------------------------------------ | ----------------------------------- |
| 新增、拆分或移动 feature 页面、组件、测试     | `.claude/rules/view-colocation.md`  |
| 新增或修改页面、布局、复杂业务区块的根元素     | `.claude/rules/source-location.md`  |
| 新增或修改图标                              | `.claude/rules/icon-usage.md`       |
| 新增或修改页面、组件的响应式布局              | `.claude/rules/container-design.md` |

新增、重命名或删除 `.claude/rules/*.md` 时，必须同步更新本表。具体细则只维护在专题规则中，本文件不重复书写。

## 常用命令与验证

```bash
pnpm dev
pnpm type-check
pnpm lint
pnpm test
pnpm build
```

- 迭代期间只运行改动相关的 spec；`type-check` 能运行就必须运行。
- 改动公共接口或跨模块共享逻辑时，收尾串行运行 `pnpm lint` 和 `pnpm test`，避免资源竞争。
- 纯文档、注释改动可跳过全量测试与 lint，并在结果中说明跳过原因。
- 手机或平板布局、首屏主题等浏览器行为发生变化时，再运行相关 Playwright 测试。

## 目录与依赖边界

| 目录            | 职责                                          |
| --------------- | -------------------------------------------- |
| `src/app/`      | 应用入口、路由和根组件                         |
| `src/features/` | 按业务功能组织页面、私有组件、API、状态和类型    |
| `src/shared/`   | 跨 feature 复用的组件、状态、样式、请求和工具等  |
| `src/mocks/`    | 开发与测试共用的 MSW handlers 及启动入口        |
| `src/tests/`    | Vitest 全局初始化                             |

- `shared` 不反向依赖 `app` 或 `features`。
- 页面使用 `features/<feature>/pages/`，测试文件采用 `*.spec.ts` 并与源码同目录。
- 只有跨页面或跨 feature 复用的代码才上提到 `components/` 或 `shared/`，具体放置规则见 `view-colocation.md`。

## 关键约定

### 请求、错误与提示

- HTTP 请求统一经过 `src/shared/api/http.ts`。
- 全局提示直接使用 Vant 的函数式提示 API，并按需引入对应样式。
- 异步流程必须处理失败分支。请求层与业务页面不得对同一个错误重复提示。

### 主题与样式

- 运行期主题切换只经过 `useThemeStore`，业务代码不直接修改 `html.dark`。
- 首屏防闪烁逻辑位于 `index.html`；修改主题存储键或初始化逻辑时，必须同步检查该脚本与 `src/shared/stores/theme.ts`。
- 页面和组件不新增硬编码颜色。语义颜色集中定义在 `src/shared/styles/theme.css`，并通过 `src/shared/styles/index.css` 的 `@theme inline` 暴露给 Tailwind。
- 样式优先使用 Tailwind；页面骨架可使用视口断点，不为迁移容器查询批量改写存量页面。

### MSW 与接口契约

- 开发浏览器和 Vitest 共用 `src/mocks/handlers.ts`，不另建互不一致的 Mock 数据入口。
- 新增或修改接口时，同步更新 feature 的 API、类型和相关 handlers；`public/mockServiceWorker.js` 必须保留。
- Vitest 将未声明 handler 的请求视为失败，发现缺失时补 handler，而不是静默访问真实接口。

### 代码风格

- TS 模块优先使用命名导出。
- 组件、API 和工具的名称应表达用途；避免仅按技术类型建立跨业务杂物目录。
- 自动导入与自动注册以 `vite.config.ts` 为准，未自动注册的组件必须显式导入。

## 文档维护

- 接口入参、响应或错误场景变化：同步 API、类型、Mock 和相关 spec。
- 依赖、环境变量、脚本、目录或使用方式变化：同步 `README.md` 的相关章节。
- 规则文件或规则触发范围变化：同步本文件的规则索引。
