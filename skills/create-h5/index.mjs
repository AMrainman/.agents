#!/usr/bin/env node
/**
 * create-h5：把本 skill 目录下 template/ 的完整快照生成为 ./<项目名>，并把模板里的通用标识换成项目名对应的值。
 *
 * - 参数校验、目录检查和内容替换都在写盘之前完成，这些环节出错时不会产生或改动任何文件。
 * - 只替换 SLOTS 表登记位置的通用标识，其余内容逐字节照搬。
 * - 目标目录已存在时，先取得确认才清空；非交互环境直接退出。
 * - 只生成文件：不安装依赖，不初始化 Git。
 *
 * 完整用法见 `node index.mjs --help`。
 */
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const TEMPLATE_DIR = resolve(fileURLToPath(import.meta.url), '..', 'template')

/** 参数或目录冲突这类用户能自行解决的问题；消息直接给用户看。 */
class UserError extends Error {}

// -----------------------------------------------------------------------------
// 项目名与标识
// -----------------------------------------------------------------------------

/** 项目名须是单一目录名，同时满足 npm 包名规则：小写字母开头，`-`、`_` 作分隔符且只写一个。 */
const NAME_PATTERN = /^[a-z][a-z0-9]*(?:[-_][a-z0-9]+)*$/
/** 与 npm 包名的长度上限一致。 */
const NAME_MAX_LENGTH = 214
/** Windows 不允许用作目录名的设备名。 */
const RESERVED_DEVICE_NAMES = new Set([
  'con',
  'prn',
  'aux',
  'nul',
  ...Array.from({ length: 9 }, (_, index) => `com${index + 1}`),
  ...Array.from({ length: 9 }, (_, index) => `lpt${index + 1}`),
])

/** 校验项目名：合法返回 null，否则返回给用户看的原因。 */
export function validateProjectName(projectName) {
  if (typeof projectName !== 'string' || projectName.length === 0) return '缺少项目名'
  if (projectName.length > NAME_MAX_LENGTH) return `长度不能超过 ${NAME_MAX_LENGTH} 个字符`
  if (!NAME_PATTERN.test(projectName)) {
    return '须以小写字母开头，只能包含小写字母、数字、- 和 _，分隔符只写一个，例如 mall-h5'
  }
  if (RESERVED_DEVICE_NAMES.has(projectName)) return '与系统设备名冲突，不能作为目录名'
  return null
}

/** 由项目名推导全部项目标识。展示名为 PascalCase，`h5` 词段因此写作 `H5`。 */
export function deriveNames(projectName) {
  const displayName = projectName
    .split(/[-_]+/)
    .map(word => word[0].toUpperCase() + word.slice(1))
    .join('')
  return {
    projectName,
    packageName: projectName,
    displayName,
    themeKey: `${projectName}-theme-mode`,
    logoInitial: displayName.charAt(0),
  }
}

// -----------------------------------------------------------------------------
// 标识槽位
// -----------------------------------------------------------------------------

/** 通用标识在模板里的写法。 */
const GENERIC = {
  packageName: 'h5',
  displayName: 'H5',
  themeKey: 'h5-theme-mode',
  logoInitial: 'H',
}

/** Markdown 一级标题里的展示名，例如 `# H5 项目约定`。 */
const MARKDOWN_TITLE = /^# H5(?=\s|$)/gm

/**
 * 标识槽位：模板里的通用标识只出现在这些「文件 + 片段」中，替换也只作用于片段之内。
 * 字符串片段按字面匹配，正则片段用于需要行首等锚点的位置。
 *
 * 模板改动后若某个片段找不到，脚本会报错并放弃生成，避免产出残留旧标识的项目。
 * 文档里普通语义的「H5」（如「可验证的 H5 技术模板」）不在表内，因此原样保留。
 */
export const SLOTS = [
  { key: 'packageName', file: 'package.json', find: '"name": "h5"' },
  { key: 'themeKey', file: 'README.md', find: '`h5-theme-mode`' },
  { key: 'themeKey', file: 'index.html', find: "'h5-theme-mode'" },
  { key: 'themeKey', file: 'src/shared/stores/theme.ts', find: "'h5-theme-mode'" },
  { key: 'themeKey', file: 'src/shared/stores/theme.spec.ts', find: "'h5-theme-mode'" },
  { key: 'themeKey', file: 'e2e/smoke.spec.ts', find: "'h5-theme-mode'" },
  { key: 'themeKey', file: 'e2e/toast-contrast.spec.ts', find: "'h5-theme-mode'" },
  { key: 'themeKey', file: 'e2e/vant-dark-contrast.spec.ts', find: "'h5-theme-mode'" },
  { key: 'displayName', file: 'AGENTS.md', find: MARKDOWN_TITLE },
  { key: 'displayName', file: 'README.md', find: MARKDOWN_TITLE },
  { key: 'displayName', file: 'index.html', find: '<title>H5</title>' },
  { key: 'displayName', file: 'src/app/router.ts', find: '· H5`' },
  { key: 'displayName', file: 'src/app/router.ts', find: "'H5'" },
  { key: 'displayName', file: 'src/features/home/pages/HomePage.vue', find: "'H5 已准备就绪'" },
  { key: 'displayName', file: 'src/shared/components/AppHeader.vue', find: '>H5</span>' },
  { key: 'displayName', file: 'e2e/toast-contrast.spec.ts', find: "'H5 已准备就绪'" },
  { key: 'logoInitial', file: 'src/shared/components/AppHeader.vue', find: 'text-primary-foreground">H</span>' },
]

/** 把 `file` 中每个槽位片段里的通用标识换成目标值；找不到的片段记入 `missing`。 */
function applySlots(file, text, names, missing) {
  let output = text
  for (const slot of SLOTS) {
    if (slot.file !== file) continue
    const replaceToken = fragment => fragment.split(GENERIC[slot.key]).join(names[slot.key])
    const { find } = slot
    if (typeof find === 'string') {
      if (output.includes(find)) output = output.split(find).join(replaceToken(find))
      else missing.push(`${slot.file} 中的「${find}」`)
    } else if (output.search(find) !== -1) {
      output = output.replace(find, replaceToken)
    } else {
      missing.push(`${slot.file} 中的 ${find}`)
    }
  }
  return output
}

// -----------------------------------------------------------------------------
// 模板遍历：不分发 .gitignore 命中项和自动生成的声明文件
// -----------------------------------------------------------------------------

/** unplugin 在首次运行 Vite（dev 或 build）时自动生成的声明文件。 */
const GENERATED_DECLARATION_FILES = ['src/auto-imports.d.ts', 'src/components.d.ts']

function isNeverDistributed(relativePath, isDirectory) {
  if (GENERATED_DECLARATION_FILES.includes(relativePath)) return true
  return isDirectory && relativePath.split('/').pop() === '.git'
}

/**
 * 把 gitignore 的 glob 转成匹配「单段名称」或「整条相对路径」的正则。
 * `*`、`?` 不跨目录；`**/` 匹配零个或多个目录；`/**` 匹配目录内的全部内容。
 */
function globToRegExp(glob) {
  let source = ''
  for (let i = 0; i < glob.length; i += 1) {
    const char = glob[i]
    if (char !== '*') {
      source += char === '?' ? '[^/]' : char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      continue
    }
    const isDouble = glob[i + 1] === '*'
    if (isDouble && glob[i + 2] === '/' && (i === 0 || glob[i - 1] === '/')) {
      source += '(?:[^/]+/)*'
      i += 2
    } else if (isDouble && i === glob.length - 2 && glob[i - 1] === '/') {
      source += '.*'
      i += 1
    } else {
      if (isDouble) i += 1
      source += '[^/]*'
    }
  }
  return new RegExp(`^${source}$`)
}

/**
 * 解析 .gitignore 文本，得到可供 isIgnored 使用的规则。
 * 覆盖常用语法：`*`、`?`、`**`，结尾 `/` 表示只匹配目录，开头 `!` 表示取反，含 `/` 的模式相对于所在目录。
 */
export function parseGitignore(text) {
  const rules = []
  for (const rawLine of text.split(/\r?\n/)) {
    let line = rawLine.replace(/[ \t]+$/, '')
    if (!line || line.startsWith('#')) continue

    let negated = false
    if (line.startsWith('!')) {
      negated = true
      line = line.slice(1)
    } else if (line.startsWith('\\!') || line.startsWith('\\#')) {
      line = line.slice(1)
    }

    const dirOnly = line.endsWith('/')
    if (dirOnly) line = line.slice(0, -1)
    const anchored = line.includes('/')
    if (anchored && line.startsWith('/')) line = line.slice(1)

    if (line) rules.push({ negated, dirOnly, anchored, pattern: globToRegExp(line) })
  }
  return rules
}

/** 判断相对路径是否被忽略；规则按书写顺序生效，后面的取反规则可以覆盖前面的规则。 */
export function isIgnored(rules, relativePath, isDirectory) {
  let ignored = false
  const name = relativePath.slice(relativePath.lastIndexOf('/') + 1)
  for (const rule of rules) {
    if (rule.dirOnly && !isDirectory) continue
    if (rule.pattern.test(rule.anchored ? relativePath : name)) ignored = !rule.negated
  }
  return ignored
}

/**
 * 列出模板中要分发的文件，相对路径一律用 /。
 * 命中 .gitignore 的条目、.git 目录和自动生成的声明文件不进入 files，而是记入 skipped，便于调用方提示；
 * 目录一旦被忽略就不再深入，与 git 的行为一致。
 */
export function collectTemplateFiles(templateDir = TEMPLATE_DIR) {
  const files = []
  const skipped = []
  const walk = (dir, prefix, inheritedRules) => {
    const gitignore = join(dir, '.gitignore')
    const rules = existsSync(gitignore)
      ? [...inheritedRules, ...parseGitignore(readFileSync(gitignore, 'utf8'))]
      : inheritedRules
    const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))
    for (const entry of entries) {
      const relativePath = prefix + entry.name
      const isDirectory = entry.isDirectory()
      if (isNeverDistributed(relativePath, isDirectory) || isIgnored(rules, relativePath, isDirectory)) {
        skipped.push(relativePath)
      } else if (isDirectory) {
        walk(join(dir, entry.name), `${relativePath}/`, rules)
      } else {
        files.push(relativePath)
      }
    }
  }
  walk(templateDir, '', [])
  return { files, skipped }
}

// -----------------------------------------------------------------------------
// 渲染与生成
// -----------------------------------------------------------------------------

/** 读取模板并完成标识替换，返回「相对路径 → 文件内容」。本函数不写盘；槽位对不上时抛错。 */
export function renderTemplate(names, templateDir = TEMPLATE_DIR) {
  const { files, skipped } = collectTemplateFiles(templateDir)
  const missing = []
  const rendered = new Map()
  for (const file of files) {
    const source = readFileSync(join(templateDir, file))
    if (!SLOTS.some(slot => slot.file === file)) {
      rendered.set(file, source)
      continue
    }
    const text = applySlots(file, source.toString('utf8'), names, missing)
    rendered.set(file, missing.length === 0 ? Buffer.from(text, 'utf8') : source)
  }
  if (missing.length > 0) {
    throw new Error(`模板与 index.mjs 的 SLOTS 表对不上，未写入任何文件：\n  ${missing.join('\n  ')}`)
  }
  return { files: rendered, skipped }
}

/** `child` 是否等于 `parent` 或位于其内部。 */
function contains(parent, child) {
  const path = relative(parent, child)
  return path === '' || (path.split(sep)[0] !== '..' && !isAbsolute(path))
}

/** 目标目录与模板目录不能互相包含：在 skill 目录里以 template 为名生成，会连模板一起删掉。 */
function assertDisjoint(targetDir, templateDir) {
  if (contains(targetDir, templateDir) || contains(templateDir, targetDir)) {
    throw new UserError(`目标目录与模板目录重叠，已取消：${targetDir}`)
  }
}

/** 目标路径的状态：不存在、已是目录、或已存在但不是目录（文件、链接）。 */
function inspectTarget(targetDir) {
  try {
    return lstatSync(targetDir).isDirectory() ? 'directory' : 'other'
  } catch (error) {
    if (error.code === 'ENOENT') return 'missing'
    throw error
  }
}

function clearDirectory(dir) {
  try {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  } catch (error) {
    throw new Error(`无法清空目录，可能有文件正被其他程序占用：${dir}\n${error.message}`)
  }
}

/** 只有明确的肯定回答才算同意；回车、其他输入、输入中断都视为拒绝。 */
const isYes = answer => ['y', 'yes', '是'].includes(answer.trim().toLowerCase())

/** 从输入流读一行回答，读到换行或流结束为止。 */
function readAnswer(stdin, stdout, prompt) {
  stdout.write(prompt)
  stdin.setEncoding('utf8')
  return new Promise(resolveAnswer => {
    let text = ''
    const finish = () => {
      stdin.off('data', onData)
      stdin.off('end', finish)
      stdin.off('error', finish)
      stdin.pause()
      resolveAnswer(text)
    }
    const onData = chunk => {
      text += chunk
      const newline = text.indexOf('\n')
      if (newline !== -1) {
        text = text.slice(0, newline)
        finish()
      }
    }
    stdin.on('data', onData)
    stdin.on('end', finish)
    stdin.on('error', finish)
  })
}

function confirmClear(targetDir, stdin, stdout) {
  const entries = readdirSync(targetDir).length
  stdout.write(`目标目录已存在：${targetDir}\n`)
  stdout.write(entries === 0 ? '这是一个空目录。\n' : `目录里已有 ${entries} 个条目。\n`)
  stdout.write('继续将清空整个目录后重新生成，被删除的文件无法恢复。\n')
  return readAnswer(stdin, stdout, '继续请输入 y，放弃请直接回车：').then(isYes)
}

/**
 * 生成项目：校验项目名 → 检查目标目录 → 读取模板并替换标识 → （已存在时）确认并清空 → 写盘。
 * 返回目标目录、推导出的标识、文件数，以及模板里被跳过的条目。
 */
export async function generate({
  projectName,
  cwd = process.cwd(),
  force = false,
  stdin = process.stdin,
  stdout = process.stdout,
  stderr = process.stderr,
  interactive = stdin.isTTY === true && !process.env.CI,
  templateDir = TEMPLATE_DIR,
}) {
  const reason = validateProjectName(projectName)
  if (reason) throw new UserError(`项目名不合法：${reason}`)

  const targetDir = resolve(cwd, projectName)
  assertDisjoint(targetDir, templateDir)

  const names = deriveNames(projectName)
  const targetState = inspectTarget(targetDir)
  if (targetState === 'other') {
    throw new UserError(`目标路径已存在且不是目录，为避免误删已取消：${targetDir}`)
  }

  // 读取模板并完成全部替换：到这里还没有写过盘
  const { files, skipped } = renderTemplate(names, templateDir)
  if (skipped.length > 0) {
    stderr.write(`警告：模板目录中下列条目未被复制（命中 .gitignore 或属于自动生成文件）：${skipped.join('、')}\n`)
  }

  if (targetState === 'directory' && !force) {
    if (!interactive) {
      throw new UserError(
        `目标目录已存在，未做任何改动：${targetDir}\n` +
          '当前是非交互环境，不会自动清空目录。用户确认可以清空后，加 --force 重新运行。'
      )
    }
    if (!(await confirmClear(targetDir, stdin, stdout))) {
      throw new UserError('已取消，目标目录保持原样。')
    }
  }

  if (targetState === 'directory') clearDirectory(targetDir)
  for (const [file, content] of files) {
    const target = join(targetDir, file)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, content)
  }
  return { targetDir, names, fileCount: files.size, replaced: targetState === 'directory', skipped }
}

// -----------------------------------------------------------------------------
// 命令行
// -----------------------------------------------------------------------------

const USAGE = '用法：node index.mjs <项目名> [--force]'

const HELP = `create-h5：从本脚本所在 skill 目录的 template/ 生成移动端 H5 项目，放到当前工作目录下的 ./<项目名>。
只生成文件：不安装依赖，不初始化 Git。

用法：
  node index.mjs <项目名> [--force]

参数：
  <项目名>  单一目录名。以小写字母开头，只能包含小写字母、数字、- 和 _，分隔符只写一个，
            不超过 214 个字符，且不能是 Windows 设备名（con、nul、com1 等）。例如 mall-h5
  --force   目标目录已存在时不再询问，直接清空后重建。目录内所有内容都会被删除，无法恢复。
  --help    显示这份说明

目标目录已存在时：
  终端内运行        询问是否清空；只有输入 y / yes / 才继续，回车、其他输入或中断都取消
  非交互环境        直接退出且不做改动（标准输入不是终端，或设置了 CI 环境变量）；
                    用户确认可以清空后，加 --force 重新运行
  目标是文件或链接  一律拒绝，不会删除

退出码：
  0  已生成
  1  未生成（参数不合法、目录已存在但未确认、模板异常、写入失败）

标识替换（以 mall-h5 为例）：
  包名 h5                  → mall-h5
  展示名 H5                → MallH5（PascalCase，h5 词段写作 H5）
  主题存储键 h5-theme-mode  → mall-h5-theme-mode
  页头徽标首字母 H         → M（展示名的首字母）
  只替换本脚本 SLOTS 表登记的位置；模板文档里普通语义的「H5」保持不变。

不分发的内容：
  模板目录中命中 .gitignore 的条目（目录被忽略后不再深入）、.git 目录，
  以及 src/auto-imports.d.ts、src/components.d.ts（由 Vite 插件在首次 dev / build 时自动生成）。

参数校验、目录检查和内容替换都在写盘之前完成；这些环节出错时不会产生或改动任何文件。
`

function parseArgs(argv) {
  const options = { projectName: undefined, force: false, help: false }
  for (const arg of argv) {
    if (arg === '--force') options.force = true
    else if (arg === '--help' || arg === '-h') options.help = true
    else if (arg.startsWith('-')) throw new UserError(`未知参数：${arg}`)
    else if (options.projectName === undefined) options.projectName = arg
    else throw new UserError(`只能提供一个项目名，多出：${arg}`)
  }
  return options
}

function printSummary({ targetDir, names, fileCount, replaced }, stdout) {
  stdout.write(`已生成 ${names.projectName}\n`)
  stdout.write(`  目录：${targetDir}\n`)
  stdout.write(`  包名：${names.packageName}\n`)
  stdout.write(`  展示名：${names.displayName}\n`)
  stdout.write(`  主题存储键：${names.themeKey}\n`)
  stdout.write(`  文件数：${fileCount}${replaced ? '（原目录已清空并重建）' : ''}\n`)
  stdout.write('后续步骤需手动执行：\n')
  stdout.write(`  cd ${names.projectName}\n  pnpm install\n  pnpm dev\n`)
}

async function main(argv) {
  const { stdout, stderr } = process
  let options
  try {
    options = parseArgs(argv)
  } catch (error) {
    stderr.write(`${error.message}\n\n${USAGE}\n`)
    return 1
  }
  if (options.help) {
    stdout.write(HELP)
    return 0
  }
  if (options.projectName === undefined) {
    stderr.write(`缺少项目名。\n\n${USAGE}\n`)
    return 1
  }

  try {
    printSummary(await generate(options), stdout)
    return 0
  } catch (error) {
    stderr.write(error instanceof UserError ? `${error.message}\n` : `生成失败：${error.stack ?? error}\n`)
    return 1
  }
}

function isEntryPoint() {
  if (!process.argv[1]) return false
  const invoked = resolve(process.argv[1])
  const self = fileURLToPath(import.meta.url)
  return process.platform === 'win32' ? invoked.toLowerCase() === self.toLowerCase() : invoked === self
}

if (isEntryPoint()) {
  // 只设置退出码、让进程自然结束，保证管道里的输出能写完。
  process.exitCode = await main(process.argv.slice(2))
}
