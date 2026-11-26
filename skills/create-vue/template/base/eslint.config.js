import { readdirSync, readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { globalIgnores } from 'eslint/config'
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript'
import pluginVue from 'eslint-plugin-vue'
import pluginImport from 'eslint-plugin-import'
import skipFormatting from '@vue/eslint-config-prettier/skip-formatting'
import pluginPrettier from 'eslint-plugin-prettier'

/**
 * 自动注册的全局组件名单，供 vue/no-undef-components 忽略（它们本就不需要手写 import）。
 * 兜底的是「模板里用了但既没 import、也不在名单」的组件：Vue 只在控制台打 warn，
 * 组件静默渲染为空。名单取自源码，避免手写清单与实际漂移：
 *  - src/shared/components/**.vue：unplugin-vue-components 按目录自动注册；
 *  - src/app/main.ts 里的 app.component(...)：应用级全局注册；
 *  - 已选择的 UI 库由 resolver 按需注册，对应组件前缀由生成脚本注入；
 *  - Vue Router 通过 app.use(router) 全局注册 RouterLink / RouterView。
 */
function autoRegisteredComponentPatterns(uiComponentPatterns = []) {
  const sharedComponents = readdirSync(new URL('./src/shared/components/', import.meta.url), { recursive: true })
    .filter(name => String(name).endsWith('.vue'))
    .map(name => `^${basename(String(name), '.vue')}$`)
  const appGlobals = [
    ...readFileSync(new URL('./src/app/main.ts', import.meta.url), 'utf8').matchAll(/app\.component\(['"]([^'"]+)['"]/g),
  ].map(match => `^${match[1]}$`)
  return [...sharedComponents, ...appGlobals, '^Router(Link|View)$', ...uiComponentPatterns]
}

export default defineConfigWithVueTs(
  {
    name: 'app/files-to-lint',
    files: ['**/*.{ts,mts,tsx,vue}'],
  },

  globalIgnores([
    '**/dist/**',
    '**/coverage/**',
    '**/node_modules/**',
    '**/public/**',
    '**/.git/**',
    '**/vite.config.ts',
    '**/eslint.config.js',
  ]),

  pluginVue.configs['flat/recommended'],
  vueTsConfigs.recommended,
  skipFormatting,

  {
    name: 'app/custom-rules',
    plugins: {
      prettier: pluginPrettier,
    },
    rules: {
      'prettier/prettier': ['error', { endOfLine: 'auto' }],
      'no-console': process.env.NODE_ENV === 'production' ? 'warn' : 'off',
      'no-debugger': process.env.NODE_ENV === 'production' ? 'warn' : 'off',
      'no-var': 'error',
      'spaced-comment': ['error', 'always', { line: { markers: ['/'] } }],
      'prefer-const': ['error', { destructuring: 'all', ignoreReadBeforeAssign: true }],
      'vue/component-name-in-template-casing': ['error', 'PascalCase'],
      // 模板里用了但未定义的组件必须显式暴露：Vue 只 warn，页面静默缺一块
      'vue/no-undef-components': ['error', { ignorePatterns: autoRegisteredComponentPatterns([/* __UI_COMPONENT_PATTERNS__ */]) }],
      'vue/attributes-order': 'error',
      'vue/multi-word-component-names': 'off',
      'vue/singleline-html-element-content-newline': 'off',
      'vue/no-v-html': 'off',
      'vue/require-default-prop': 'off',
    },
  },

  {
    name: 'app/no-import-cycle',
    // 防 feature 级循环依赖：依赖方向保持单向（shared → features → feature 内部），出现环在此报错
    files: ['src/**/*.{ts,mts,tsx,vue}'],
    plugins: {
      import: pluginImport,
    },
    settings: {
      // no-cycle 跟进依赖时需要自行解析被导入文件：.ts/.tsx 显式指定 TS 解析器
      'import/parsers': {
        '@typescript-eslint/parser': ['.ts', '.tsx'],
      },
      'import/resolver': {
        typescript: { project: './tsconfig.app.json' },
      },
    },
    rules: {
      // allowUnsafeDynamicCyclicDependency：放行动态 import 形成的环（运行时延迟解析的刻意 seam）；静态环依然报错
      'import/no-cycle': ['error', { ignoreExternal: true, allowUnsafeDynamicCyclicDependency: true }],
    },
  },
  // __DUAL_RESTRICT_IMPORTS__
)
