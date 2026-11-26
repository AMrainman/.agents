---
description: "创建新项目时，生成 Vue 3 + TypeScript + Vite 项目骨架（内置 Router/MSW/ESLint/Prettier/Vitest/auto-import/多环境构建），支持选择端适配；Web 端固定 Element Plus，不预装图标库"
disable-model-invocation: true
allowed-tools: Bash, Read, Write, Edit
---

# create-vue

在当前目录生成一个 Vue 3 项目骨架。以文本对话收集用户选择，然后调用生成脚本。

骨架**内置**（无需询问）：Vue Router、MSW、ESLint、Prettier、Vitest、unplugin-auto-import、unplugin-vue-components、Tailwind CSS + SCSS、Pinia、日/夜主题、多环境构建（dev/test/prod）。

## 用法

```bash
/create-vue [project-name]
```

- 带 `project-name`（如 `/create-vue vue3`）：在当前目录创建同名子目录并在其中生成项目；**若已有同名文件夹，提示用户是否覆盖；若已有同名文件，直接结束创建并提示用户**。
- 不带 `project-name`：在当前目录直接生成（见步骤 1 的目录检查）。

## 执行步骤

1. **检查目录状态**：
   - 若命令带了项目名：用 Bash 执行 `ls -la <project-name>` 检查同名文件/文件夹是否已存在：
     - 同名文件夹：提示用户「当前目录已存在名为 `<project-name>` 的文件夹，覆盖将删除该文件夹及其全部内容，是否继续？」并等待回复。用户确认后继续，生成时追加 `--force`；用户拒绝则结束创建。
     - 同名文件：提示用户「当前目录已存在名为 `<project-name>` 的文件，创建已取消」并**直接结束**。
   - 若没带项目名：用 Bash 执行 `ls -la` 查看当前目录。若目录非空（除 `README.md` 外），向用户说明情况并等待用户决定是否继续。

2. **询问端适配**：以文本向用户提问（二选一），格式如下：

   > 目标端是？
   > 1. 仅 Web 端 —— 不生成平台适配层与响应式方案，业务代码直接使用 Element Plus
   > 2. 双端适配（桌面 + 移动 H5）—— 容器查询响应式 + platform 基础组件 + useDialog / toast，锁定 UI 库为 Element Plus + Vant
   >
   > 直接回复序号或名称即可。

   等待用户回复后进入步骤 3。用户未作答或回复模糊时，按「仅 Web 端」处理并说明。

3. **解析选项**：映射为：
   - `dualPlatform`: 布尔值（选择「双端适配」为 `true`）
   - `uiLibrary`: 固定为 `element-plus`（双端适配时由脚本自动锁定为 Element Plus + Vant）
   - `iconLibrary`: 固定为 `other`，不预装图标库

4. **向用户确认**：以文本形式列出解析后的配置，例如：
   "将生成以下配置：端适配 [仅 Web 端]，UI 库 [Element Plus]，图标库 [不预装]。内置 Vue Router / MSW / ESLint / Prettier / Vitest / auto-import。确认请回复 y，修改请直接说明。"

5. **生成项目**：用户确认后，调用 Bash：

   ```bash
   node ~/.agents/skills/create-vue/index.js [project-name] --options '<json>' [--force]
   ```

   其中 `[project-name]` 为步骤 1 中用户给出的项目名（未提供则省略），`<json>` 是步骤 3 构造的 JSON 字符串。仅当用户已确认覆盖同名文件夹时追加 `--force`；脚本会在生成前删除该文件夹。同名文件及未获确认的同名文件夹仍由脚本拦截。

6. **报告结果**：生成完成后告知用户项目骨架已生成（含 `AGENTS.md` 规则清单、`.claude/rules/` 强制规范与多环境 `.env`），并提示手动执行 `npm install` 与 `npm run dev`。
   - `package.json` 已内置 `postinstall` 脚本（`msw init public/ --save`），执行 `npm install` 后自动生成 `public/mockServiceWorker.js`，避免开发环境出现「应用启动失败」。
   - 开发环境的 MSW worker 启动失败时，应用会输出警告并继续使用真实接口，不会因 Mock 启动失败而白屏。
   - `docs/agents/domain.md` 提供领域文档指引；`GLOSSARY.md` 与 ADR 在产生实际术语或决策时按需创建，不预置空文件。

## 选项 JSON 示例

仅 Web 端：

```json
{
  "dualPlatform": false,
  "uiLibrary": "element-plus",
  "iconLibrary": "other"
}
```

双端适配示例（`uiLibrary` 会被脚本忽略并锁定为 Element Plus + Vant）：

```json
{
  "dualPlatform": true,
  "uiLibrary": "element-plus",
  "iconLibrary": "other"
}
```

## 选项 value 对照表

| 分组 | 显示名称 | value |
|---|---|---|
| 端适配 | 仅 Web 端 | `dualPlatform: false` |
| 端适配 | 双端适配（桌面 + 移动 H5） | `dualPlatform: true` |
| UI 库 | Element Plus | `element-plus` |
| 图标库 | 不预装 | `iconLibrary: other` |

## 模板结构

```
skills/create-vue/template/
├── base/                  # 必选核心（含内置插件、.claude/rules/、领域文档指引与多环境 .env）
└── dual-platform/         # 双端适配附加文件（platform 组件（含 Icon）/ usePlatform / useDialog / toast / HomeView 覆盖）
```

`vite.config.ts`、`vitest.config.ts`、`AGENTS.md` 由 `lib/generate.js` 按选项动态生成；不选双端适配时会自动移除 `@tailwindcss/container-queries` 依赖与 tailwind 插件配置，选双端适配时 `vite.config.ts` 会额外启用 basic-ssl（仅 dev serve 生效）。

## 禁止行为

- 不要生成 Home / About 之外的任何业务页面或业务组件。
- 不要生成业务相关的 MSW handlers（只保留 `/api/health` 示例）。
