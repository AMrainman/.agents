import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { dirname, join, resolve } from 'path'
import { fileURLToPath } from 'url'
import {
  UI_LIBRARY_DEPS,
  ICON_LIBRARY_DEPS,
  UI_LIBRARY_NAMES,
  ICON_LIBRARY_NAMES,
  UI_RESOLVER_IMPORTS,
  UI_RESOLVER_CALLS,
  UI_RESOLVER_TEST_CALLS,
} from './choices.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const TEMPLATE_ROOT = resolve(__dirname, '../template')

/**
 * options 结构：
 * {
 *   dualPlatform: boolean,                              // 双端适配（桌面 + 移动 H5）
 *   uiLibrary: 'element-plus' | 'ant-design-vue' | 'other', // dualPlatform 时忽略，自动锁定 EP + Vant
 *   iconLibrary: 'fontawesome' | 'iconify' | 'other'
 * }
 */
export async function generateProject(targetDir, options) {
  if (!existsSync(targetDir)) {
    mkdirSync(targetDir, { recursive: true })
  }

  const dual = !!options.dualPlatform
  const uiLibraries = dual ? ['element-plus', 'vant'] : options.uiLibrary && options.uiLibrary !== 'other' ? [options.uiLibrary] : []
  const iconLibrary = options.iconLibrary && options.iconLibrary !== 'other' ? options.iconLibrary : null

  copyBase(targetDir)
  patchPackageJson(targetDir, { dual, uiLibraries, iconLibrary })
  patchTailwindConfig(targetDir, { dual })
  patchEslintConfig(targetDir, { dual, uiLibraries })
  patchStylesIndex(targetDir, { uiLibraries })
  generateViteConfig(targetDir, { dual, uiLibraries })
  generateVitestConfig(targetDir, { uiLibraries })
  generateAgentsMd(targetDir, { dual, uiLibraries, iconLibrary })

  if (dual) {
    cpSync(join(TEMPLATE_ROOT, 'dual-platform', 'src'), join(targetDir, 'src'), { recursive: true, force: true })
  }
}

function copyBase(targetDir) {
  cpSync(join(TEMPLATE_ROOT, 'base'), targetDir, { recursive: true })
}

function patchPackageJson(targetDir, { dual, uiLibraries, iconLibrary }) {
  const pkgPath = join(targetDir, 'package.json')
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'))

  for (const ui of uiLibraries) {
    Object.assign(pkg.dependencies, UI_LIBRARY_DEPS[ui])
  }
  if (iconLibrary) {
    Object.assign(pkg.dependencies, ICON_LIBRARY_DEPS[iconLibrary])
  }
  if (dual) {
    // 双端真机调试（摄像头/麦克风等能力要求安全上下文）需要开发服务支持 HTTPS
    pkg.devDependencies['@vitejs/plugin-basic-ssl'] = '^2.3.0'
  } else {
    delete pkg.devDependencies['@tailwindcss/container-queries']
  }

  pkg.dependencies = sortKeys(pkg.dependencies)
  pkg.devDependencies = sortKeys(pkg.devDependencies)
  writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n')
}

function sortKeys(obj) {
  return Object.fromEntries(Object.entries(obj).sort(([a], [b]) => a.localeCompare(b)))
}

function patchTailwindConfig(targetDir, { dual }) {
  if (dual) return
  const configPath = join(targetDir, 'tailwind.config.ts')
  const content = readFileSync(configPath, 'utf-8')
    .replace("import containerQueries from '@tailwindcss/container-queries'\n", '')
    .replace('  plugins: [containerQueries],\n', '')
  writeFileSync(configPath, content)
}

const DUAL_ESLINT_BLOCK = `
  {
    name: 'app/restrict-ui-direct-import',
    // 业务代码禁止直接引入 element-plus / vant 的函数式 API，必须经由统一封装；
    // 封装层（src/shared）不受限。allowTypeImports 保持 import type 可用。
    files: ['src/features/**/*.{ts,mts,tsx,vue}', 'src/app/**/*.{ts,mts,tsx,vue}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'element-plus',
              importNames: ['ElMessage', 'ElMessageBox', 'ElNotification', 'ElLoading'],
              allowTypeImports: true,
              message: '请使用 @/shared/utils/toast 的 toast / @/shared/composables/useDialog 的 useDialog',
            },
            {
              name: 'vant',
              importNames: [
                'showToast',
                'showFailToast',
                'showSuccessToast',
                'showLoadingToast',
                'showDialog',
                'showConfirmDialog',
                'Dialog',
                'Toast',
              ],
              allowTypeImports: true,
              message: '请使用 @/shared/utils/toast 的 toast / @/shared/composables/useDialog 的 useDialog',
            },
          ],
        },
      ],
    },
  },`

const UI_ESLINT_COMPONENT_PATTERNS = {
  'element-plus': ["'^El[A-Z]'", "'^el-'"],
  vant: ["'^Van[A-Z]'", "'^van-'"],
  'ant-design-vue': ["'^A[A-Z]'", "'^a-'"],
}

function patchEslintConfig(targetDir, { dual, uiLibraries }) {
  const configPath = join(targetDir, 'eslint.config.js')
  const content = readFileSync(configPath, 'utf-8')
  const uiPatterns = uiLibraries.flatMap(ui => UI_ESLINT_COMPONENT_PATTERNS[ui] || [])
  const withUiPatterns = content.replace('[/* __UI_COMPONENT_PATTERNS__ */]', `[${uiPatterns.join(', ')}]`)
  const replaced = dual
    ? withUiPatterns.replace('  // __DUAL_RESTRICT_IMPORTS__', DUAL_ESLINT_BLOCK)
    : withUiPatterns.replace('\n  // __DUAL_RESTRICT_IMPORTS__', '')
  writeFileSync(configPath, replaced)
}

function patchStylesIndex(targetDir, { uiLibraries }) {
  const indexPath = join(targetDir, 'src/shared/styles/index.css')
  const content = readFileSync(indexPath, 'utf-8')
  const mappingImports = []
  if (uiLibraries.includes('element-plus')) {
    mappingImports.push(
      '/* Element Plus 变量映射：--el-* 引用 theme.css 语义 token，随 .dark 自动切换日夜间 */\n@import \'./element-plus-theme.css\';'
    )
  }
  if (uiLibraries.includes('vant')) {
    mappingImports.push(
      '/* Vant 变量映射：--van-* 引用 theme.css 语义 token，随 .dark 自动切换日夜间 */\n@import \'./vant-theme.css\';'
    )
  }
  if (!mappingImports.length) return
  writeFileSync(indexPath, content + '\n' + mappingImports.join('\n') + '\n')
}

function generateViteConfig(targetDir, { dual, uiLibraries }) {
  const hasElementPlus = uiLibraries.includes('element-plus')
  const resolverImports = uiLibraries.map(ui => UI_RESOLVER_IMPORTS[ui]).filter(Boolean)

  const imports = [
    "import { defineConfig } from 'vite'",
    "import vue from '@vitejs/plugin-vue'",
    "import { resolve } from 'path'",
    "import AutoImport from 'unplugin-auto-import/vite'",
    "import Components from 'unplugin-vue-components/vite'",
  ]
  if (resolverImports.length) {
    imports.push(`import { ${resolverImports.join(', ')} } from 'unplugin-vue-components/resolvers'`)
  }
  if (dual) {
    imports.push("import basicSsl from '@vitejs/plugin-basic-ssl'")
  }

  const componentsResolvers = uiLibraries.map(ui => UI_RESOLVER_CALLS[ui]).filter(Boolean)

  const pluginLines = [
    ...(dual
      ? [
          '    // 仅在开发服务时生成自签证书启用 HTTPS（便于手机通过 https://<本机IP> 真机调试）',
          '    ...(isServe ? [basicSsl()] : []),',
        ]
      : []),
    '    vue(),',
    '    AutoImport({',
    "      imports: ['vue', 'vue-router', 'pinia'],",
    "      dts: 'src/auto-imports.d.ts',",
    "      dirs: ['src/shared/composables', 'src/shared/stores'],",
    '      vueTemplate: true,',
    '      eslintrc: {',
    '        enabled: true,',
    '      },',
    ...(hasElementPlus ? ['      resolvers: [ElementPlusResolver()],'] : []),
    '    }),',
    '    Components({',
    "      dirs: ['src/shared/components'],",
    "      dts: 'src/components.d.ts',",
    '      deep: true,',
    ...(componentsResolvers.length ? [`      resolvers: [${componentsResolvers.join(', ')}],`] : []),
    '    }),',
  ]

  const configBody = [
    '  css: {',
    '    preprocessorOptions: {',
    '      scss: {',
    '        // 自动注入全局变量与 mixin，组件 <style lang="scss"> 中可直接使用，无需手动引入',
    '        additionalData:',
    '          \'@use "@/shared/styles/scss/variables" as *;@use "@/shared/styles/scss/mixins" as *;\',',
    '      },',
    '    },',
    '  },',
    '  plugins: [',
    ...pluginLines,
    '  ],',
    '  resolve: {',
    '    alias: {',
    "      '@': resolve(import.meta.dirname, 'src'),",
    '    },',
    '  },',
  ].join('\n')

  // 双端适配时包一层函数：serve（dev/preview）启用 basicSsl，build 时忽略
  const content = dual
    ? `${imports.join('\n')}

export default defineConfig(({ command }) => {
  // serve = vite / vite preview；build = vite build。仅开发服务启用 HTTPS
  const isServe = command === 'serve'

  return {
${configBody}
  }
})
`
    : `${imports.join('\n')}

export default defineConfig({
${configBody}
})
`

  writeFileSync(join(targetDir, 'vite.config.ts'), content)
}

function generateVitestConfig(targetDir, { uiLibraries }) {
  const hasElementPlus = uiLibraries.includes('element-plus')
  const hasUi = uiLibraries.length > 0

  const imports = [
    "import { resolve } from 'path'",
    "import { defineConfig } from 'vitest/config'",
    "import vue from '@vitejs/plugin-vue'",
    "import Components from 'unplugin-vue-components/vite'",
  ]
  const resolverImports = uiLibraries.map(ui => UI_RESOLVER_IMPORTS[ui]).filter(Boolean)
  if (resolverImports.length) {
    imports.push(`import { ${resolverImports.join(', ')} } from 'unplugin-vue-components/resolvers'`)
  }

  const resolvers = uiLibraries.map(ui => UI_RESOLVER_TEST_CALLS[ui]).filter(Boolean)
  const noExternal = uiLibraries.map(ui => `'${ui}'`)

  const cssIgnorePlugin = `
/**
 * 测试环境忽略 .css 导入（UI 库组件样式在 jsdom 中无需解析）。
 * 不拦 .vue 虚拟样式请求（含 ?vue 查询），否则 vite:vue 取不到源文件描述符。
 */
const cssIgnorePlugin = {
  name: 'css-ignore',
  enforce: 'pre' as const,
  resolveId(id: string) {
    if (id.endsWith('.css') && !id.includes('?vue')) {
      return '\\0css-ignore:' + id
    }
  },
  load(id: string) {
    if (id.startsWith('\\0css-ignore:')) {
      return ''
    }
  },
}
`

  const plugins = `    vue(),${hasUi ? '\n    cssIgnorePlugin,' : ''}
    // 与 Vite 开发端一致解析共享组件；不启用 AutoImport，避免注入 import 竞争 <script setup> 宏编译。
    Components({
      dirs: ['src/shared/components'],
      resolvers: [${resolvers.join(', ')}],
      // 不生成 dts；类型声明由 vite.config 生成的 src/components.d.ts 提供
      dts: false,
    }),`

  const content = `${imports.join('\n')}
${hasUi ? cssIgnorePlugin : ''}
export default defineConfig({
  css: {
    preprocessorOptions: {
      scss: {
        // 与 vite.config 一致：自动注入全局变量与 mixin，保证组件内 scss 在测试中可编译
        additionalData: '@use "@/shared/styles/scss/variables" as *;@use "@/shared/styles/scss/mixins" as *;',
      },
    },
  },
  plugins: [
${plugins}
  ],
  resolve: {
    alias: {
      '@': resolve(import.meta.dirname, 'src'),
    },
  },${hasUi ? `\n  ssr: {\n    noExternal: [${noExternal.join(', ')}],\n  },` : ''}
  test: {
    environment: 'jsdom',
    // 使用绝对路径避免嵌套在其他 vitest 项目下时相对路径解析错误
    setupFiles: [resolve(import.meta.dirname, 'vitest.setup.ts')],
    globals: true,
  },
})
`

  writeFileSync(join(targetDir, 'vitest.config.ts'), content)
}

function generateAgentsMd(targetDir, { dual, uiLibraries, iconLibrary }) {
  const stack = [
    'Vue 3 + Pinia + TypeScript + Vite + Tailwind CSS + SCSS + Vue Router + MSW + ESLint + Prettier + Vitest',
    ...uiLibraries.map(ui => UI_LIBRARY_NAMES[ui]),
    ...(iconLibrary ? [ICON_LIBRARY_NAMES[iconLibrary]] : []),
  ].join(' + ')

  const lines = [
    '# AGENTS.md',
    '',
    'This file provides guidance to AI coding assistants (pi / Claude Code / etc.) when working with code in this repository.',
    '',
    '## 项目概述',
    '',
    `基于 ${stack} 的项目骨架${dual ? '（桌面 / 移动 H5 双端）' : '（仅 Web 端）'}。`,
    '',
    '## 强制规则（修改 src 前必读）',
    '',
    '以下文档均为本项目的强制规范。修改 `src` 下代码前，必须读取与任务相关的规则；即使当前工具不支持自动加载 `.claude/rules`，也必须按此清单手动读取并遵守。',
    '',
    '- `.claude/rules/container-design.md` — 容器查询、容器断点及视口断点使用限制；新增或修改组件样式、响应式布局时阅读。',
    '- `.claude/rules/icon-usage.md` — 图标库选型、尺寸规范及内联 SVG 限制；新增或修改图标时阅读。',
    '- `.claude/rules/source-location.md` — 使用 `data-module` 标识关键模块根元素；新增或修改视图、布局、复杂业务组件及独立业务区块时阅读。',
    '- `.claude/rules/view-colocation.md` — 视图就近目录化、自治弹窗职责、命名及测试位置；新增、拆分或移动 `src/features` 下的视图与页面私有组件时阅读。',
    '',
    '新增 `.claude/rules/*.md` 文档时，必须同步在本清单中显式声明。',
    '',
    '## 常用命令',
    '',
    '```bash',
    'npm run dev',
    'npm run type-check',
    'npm run build          # 类型检查 + 生产构建',
    'npm run build:dev      # 加载 .env.development',
    'npm run build:test     # 加载 .env.test',
    'npm run build:prod     # 加载 .env.production',
    'npm run test',
    'npm run lint',
    'npm run lint:fix',
    'npm run format',
    '```',
    '',
    '### 测试成本纪律',
    '',
    '- 全量 `npm run test` 只作收尾验收，不用于迭代验证；执行时需给足 timeout（或按目录分批跑）。',
    '- 迭代期只跑本次改动的 spec 文件：`npx vitest run <改动文件的 spec 路径>`（如 `npx vitest run src/shared/components/__tests__/ThemeToggle.spec.ts`），多处同区改动可直接给目录。',
    '- `npm run type-check` 与测试可并行发出，不要串行等待。',
    '',
    '## 目录结构',
    '',
    '- `src/app/` — 应用入口（main.ts bootstrap）与全局路由（router.ts）',
    '- `src/layouts/` — 布局组件（DefaultLayout）',
    '- `src/features/` — 按业务功能组织，每个功能按需包含 `api/`、`components/`、`composables/`、`stores/`、`types/`、`utils/`、`views/`',
    '- `src/shared/` — 跨功能复用的组件、组合式函数、store、常量、类型、工具与样式',
    ...(dual ? ['- `src/shared/components/platform/` — 双端自适应基础组件（element-plus / vant 封装）'] : []),
    '- `src/mocks/` — MSW mock（browser.ts / server.ts / handlers.ts）',
    '- `.claude/rules/` — 强制开发规范（清单见上）',
    '- `.env.development` / `.env.test` / `.env.production` — 多环境构建变量（`VITE_*` 前缀）',
    '',
    '## 关键约定',
    '',
    '### 日间/夜间模式',
    '',
    '- Tailwind 配置 `darkMode: \'class\'`，主题类挂载在 `document.documentElement`。',
    '- 默认跟随系统偏好；手动切换后读取 `localStorage`。',
    '- 统一通过 `themeStore.setTheme()` 或 `useTheme()` 切换主题，不要直接操作 DOM。',
    ...(uiLibraries.includes('element-plus')
      ? ['- Element Plus 的 `--el-*` 变量已由 `src/shared/styles/element-plus-theme.css` 映射到 theme.css 语义 token，随 `.dark` 自动切换。']
      : []),
    ...(uiLibraries.includes('ant-design-vue')
      ? ['- Ant Design Vue 4.x 为 cssinjs，暗色需在根节点用 `ConfigProvider` 配置 theme algorithm，骨架未内置，需自行接入。']
      : []),
    ...(uiLibraries.includes('vant')
      ? ['- Vant 的 `--van-*` 变量已由 `src/shared/styles/vant-theme.css` 映射到 theme.css 语义 token，随 `.dark` 自动切换。']
      : []),
    '',
    '### MSW Mock',
    '',
    '- 开发环境自动注册 MSW worker（main.ts 中 `enableMocking`）；REST handlers 放在 `src/mocks/handlers.ts`（骨架仅保留 `/api/health` 示例）。',
    '- 测试环境在 `vitest.setup.ts` 中启用 `msw/node` server。',
    '- `public/mockServiceWorker.js` 由 `postinstall`（`msw init public/ --save`）自动生成，属公共生成文件：必须存在、禁止手动修改；mock 逻辑一律写在 handlers 中。',
    '',
    '### 多环境构建',
    '',
    '- `build:dev` / `build:test` / `build:prod` 分别加载 `.env.development` / `.env.test` / `.env.production`。',
    '- 环境变量统一以 `VITE_` 前缀暴露，经 `import.meta.env.VITE_*` 读取；骨架占位变量为 `VITE_API_BASE_URL`。',
    '',
    '### 代码规范',
    '',
    '- 优先使用命名导出。',
    '- 异步操作必须有错误处理。',
    '- CSS 优先使用 Tailwind 原子类，复杂效果再用组件内 `<style lang="scss" scoped>`。',
    '',
    '### SCSS 样式',
    '',
    '- 全局变量与 mixin 位于 `src/shared/styles/scss/`（variables.scss / mixins.scss），经 vite `additionalData` 自动注入，组件内直接使用，禁止手动 import。',
    '- 颜色禁止硬编码，统一使用 `rgb(var(--color-*))`（底层是 theme.css 的 CSS 变量），否则日间/夜间模式失效。',
    '- 注入文件中只允许定义变量与 mixin，禁止写产生 CSS 输出的规则。',
    '',
  ]

  if (dual) {
    lines.push(
      '### 基础组件与统一封装（业务代码禁止绕过）',
      '',
      '- 确认弹窗：`useDialog()`（`src/shared/composables/useDialog.ts`），禁止直接使用 `ElMessageBox`、vant `showConfirmDialog`。',
      '- 轻提示：`toast()`（`src/shared/utils/toast.ts`），禁止直接使用 `ElMessage`、vant `showToast`。',
      '- 平台判断：`usePlatform()`（`src/shared/composables/usePlatform.ts`）；UI 组件一律优先使用 `src/shared/components/platform/` 下的基础组件（简单命名如 `Button.vue`，props 与 element-plus 对齐），新增需求先扩展基础组件。',
      '- 业务代码禁止直接引入 element-plus / vant 的组件与函数式 API（ESLint `no-restricted-imports` 已强制拦截函数式 API）。',
      '- 容器自适应遵循 `.claude/rules/container-design.md`：组件内部严禁 `md:` 等视口断点，响应式组件由父容器 `@container` + 容器断点实现。',
      ''
    )
  }

  lines.push(
    '## 文档维护',
    '',
    '- 当 `package.json` 中的依赖（dependencies / devDependencies）发生变更时，及时更新 `README.md` 中的 packages 模块说明。',
    '- 新增或修改 `.claude/rules/*.md` 时，同步更新本文件「强制规则」清单。',
    '- README.md / AGENTS.md 等通用文档与代码保持同步：影响上手路径的变更（脚本、目录结构、环境变量、约定）须同步更新对应文档。',
    '',
    '## 领域文档',
    '',
    '- 单上下文（single-context）：根目录 `GLOSSARY.md` + `docs/adr/`，消费规则见 `docs/agents/domain.md`。',
    '- 术语表与 ADR 在术语或决策实际确定时按需创建；尚不存在时静默继续，不要预生成空的 GLOSSARY.md 或 ADR 目录。',
    ''
  )

  writeFileSync(join(targetDir, 'AGENTS.md'), lines.join('\n'))
}
