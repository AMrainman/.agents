import { readdirSync, readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { globalIgnores } from 'eslint/config'
import globals from 'globals'
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript'
import pluginVue from 'eslint-plugin-vue'
import pluginOxlint from 'eslint-plugin-oxlint'
import skipFormatting from '@vue/eslint-config-prettier/skip-formatting'
import pluginPrettier from 'eslint-plugin-prettier'
import pluginImport from 'eslint-plugin-import'

/** 与 unplugin 自动注册保持一致，避免把全局组件误报为未定义。 */
function autoRegisteredComponentPatterns() {
  const sharedComponents = readdirSync(new URL('./src/shared/components/', import.meta.url), {
    recursive: true,
  })
    .filter(name => String(name).endsWith('.vue'))
    .map(name => `^${basename(String(name), '.vue')}$`)
  const appGlobals = [
    ...readFileSync(new URL('./src/app/main.ts', import.meta.url), 'utf8').matchAll(
      /app\.component\(['"]([^'"]+)['"]/g
    ),
  ].map(match => `^${match[1]}$`)
  return [...sharedComponents, ...appGlobals, '^Router(View|Link)$', '^Van[A-Z]', '^van-']
}

export default defineConfigWithVueTs(
  {
    name: 'app/files-to-lint',
    files: ['**/*.{ts,mts,tsx,vue}'],
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
  },
  globalIgnores([
    '**/dist/**',
    '**/coverage/**',
    '**/node_modules/**',
    '**/playwright-report/**',
    '**/test-results/**',
    '**/public/**',
    '**/src/auto-imports.d.ts',
    '**/src/components.d.ts',
    '**/vite.config.ts',
    '**/eslint.config.js',
  ]),
  pluginVue.configs['flat/recommended'],
  vueTsConfigs.recommended,
  ...pluginOxlint.configs['flat/recommended'],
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
      'no-unused-vars': 'off',
      'no-var': 'error',
      'spaced-comment': ['error', 'always', { line: { markers: ['/'] } }],
      camelcase: ['error', { properties: 'always' }],
      'arrow-body-style': ['off', 'as-needed'],
      'comma-dangle': [
        'error',
        {
          arrays: 'always-multiline',
          objects: 'always-multiline',
          imports: 'always-multiline',
          exports: 'always-multiline',
          functions: 'never',
        },
      ],
      'prefer-const': ['error', { destructuring: 'all', ignoreReadBeforeAssign: true }],
      'key-spacing': ['error', { beforeColon: false, afterColon: true }],
      'vue/component-name-in-template-casing': ['error', 'PascalCase'],
      'vue/no-undef-components': ['error', { ignorePatterns: autoRegisteredComponentPatterns() }],
      'vue/order-in-components': 'error',
      'vue/attributes-order': 'error',
      'vue/multi-word-component-names': 'off',
      'vue/singleline-html-element-content-newline': 'off',
      'vue/no-v-html': 'off',
      'vue/attribute-hyphenation': 'off',
      'vue/require-default-prop': 'off',
    },
  },
  {
    name: 'app/no-import-cycle',
    files: ['src/**/*.{ts,mts,tsx,vue}'],
    plugins: {
      import: pluginImport,
    },
    settings: {
      'import/parsers': {
        '@typescript-eslint/parser': ['.ts', '.tsx'],
      },
      'import/resolver': {
        typescript: { project: './tsconfig.app.json' },
      },
    },
    rules: {
      'import/no-cycle': ['error', { ignoreExternal: true, allowUnsafeDynamicCyclicDependency: true }],
    },
  },
)
