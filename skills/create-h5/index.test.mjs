import { afterEach, beforeEach, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { Readable, Writable } from 'node:stream'
import { fileURLToPath } from 'node:url'
import {
  SLOTS,
  collectTemplateFiles,
  deriveNames,
  generate,
  isIgnored,
  parseGitignore,
  renderTemplate,
  validateProjectName,
} from './index.mjs'

const SKILL_DIR = dirname(fileURLToPath(import.meta.url))
const SCRIPT = join(SKILL_DIR, 'index.mjs')
const TEMPLATE_DIR = join(SKILL_DIR, 'template')

/** 模板里普通语义的「H5」：属于产品文案，生成时必须原样保留。 */
const PROSE_H5 = [
  ['AGENTS.md', '单端 H5 项目'],
  ['README.md', '手机 H5 示例项目'],
  ['e2e/smoke.spec.ts', "'可验证的 H5 技术模板'"],
  ['src/features/home/pages/HomePage.vue', '可验证的 H5 技术模板'],
  ['src/features/home/pages/HomePage.vue', '面向手机 H5，并兼顾 iPad'],
]

/** 独立成词的标识；前后紧挨字母、数字等时不算，例如 mall-h5-theme-mode 里的 h5-theme-mode。 */
const TOKEN = {
  displayName: /(?<![A-Za-z0-9_])H5(?![A-Za-z0-9_])/g,
  packageName: /(?<![A-Za-z0-9_-])h5(?![A-Za-z0-9_-])/g,
  themeKey: /(?<![A-Za-z0-9_-])h5-theme-mode(?![A-Za-z0-9_-])/g,
}

let workDir

beforeEach(() => {
  workDir = mkdtempSync(join(tmpdir(), 'create-h5-'))
})

afterEach(() => {
  rmSync(workDir, { recursive: true, force: true })
})

// ---------------------------------------------------------------------------
// 工具函数
// ---------------------------------------------------------------------------

/** 字符串按字面计数；正则须带 g 标志。 */
function countMatches(text, pattern) {
  return typeof pattern === 'string' ? text.split(pattern).length - 1 : (text.match(pattern) ?? []).length
}

function total(texts, pattern) {
  return [...texts.values()].reduce((sum, text) => sum + countMatches(text, pattern), 0)
}

function listFiles(dir, prefix = '') {
  return readdirSync(dir, { withFileTypes: true })
    .flatMap(entry => {
      const path = prefix + entry.name
      return entry.isDirectory() ? listFiles(join(dir, entry.name), `${path}/`) : [path]
    })
    .sort()
}

/** 列出目录下的全部条目（含子目录本身），用于比对「有没有被改动」。 */
function listTree(dir, prefix = '') {
  return readdirSync(dir, { withFileTypes: true })
    .flatMap(entry => {
      const path = prefix + entry.name
      return entry.isDirectory() ? [path, ...listTree(join(dir, entry.name), `${path}/`)] : [path]
    })
    .sort()
}

function readTexts(dir) {
  return new Map(listFiles(dir).map(file => [file, readFileSync(join(dir, file), 'utf8')]))
}

/** 把模板复制到临时目录，用于构造被污染或被改坏的模板。 */
function copyTemplate() {
  const dir = join(workDir, 'template')
  cpSync(TEMPLATE_DIR, dir, { recursive: true })
  return dir
}

function writeFile(root, file, content) {
  mkdirSync(dirname(join(root, file)), { recursive: true })
  writeFileSync(join(root, file), content)
}

/** 在临时目录里运行命令行。标准输入是管道，因此是非交互环境。 */
function run(args, cwd = workDir) {
  const env = { ...process.env }
  delete env.CI
  return spawnSync(process.execPath, [SCRIPT, ...args], { cwd, encoding: 'utf8', env })
}

class CollectStream extends Writable {
  text = ''
  _write(chunk, _encoding, callback) {
    this.text += chunk.toString()
    callback()
  }
}

function generateInteractively(answers) {
  const stdout = new CollectStream()
  const stderr = new CollectStream()
  const pending = generate({
    projectName: 'mall-h5',
    cwd: workDir,
    interactive: true,
    stdin: Readable.from(answers),
    stdout,
    stderr,
  })
  return { pending, stdout, stderr }
}

/** 在目标位置预置一个带旧文件的目录，返回快照。 */
function createStaleTarget() {
  writeFile(workDir, 'mall-h5/old/keep.txt', 'keep me')
  writeFile(workDir, 'mall-h5/package.json', '{"name":"stale"}')
  return listTree(join(workDir, 'mall-h5'))
}

// ---------------------------------------------------------------------------
// 项目名与标识
// ---------------------------------------------------------------------------

describe('项目名', () => {
  test('合法的项目名通过校验', () => {
    for (const name of ['mall-h5', 'h5', 'mall_h5', 'v2', 'admin-h5-v2']) {
      assert.equal(validateProjectName(name), null, name)
    }
  })

  test('不安全或不合规的项目名被拒绝', () => {
    const rejected = [
      '', '.', '..', '../escape', 'a/b', 'a\\b', '/abs', 'C:abs',
      'Mall-H5', 'mall h5', ' mall-h5', 'mall-h5 ', '-mall', 'mall-', 'mall--h5', '_mall', 'a.b',
      'con', 'nul', 'com1', 'lpt9', 'x'.repeat(215), '商城h5',
    ]
    for (const name of rejected) {
      const reason = validateProjectName(name)
      assert.equal(typeof reason, 'string', `应被拒绝：${JSON.stringify(name)}`)
      assert.ok(reason.length > 0, `应说明原因：${JSON.stringify(name)}`)
    }
  })

  test('由项目名推导包名、展示名、主题存储键和徽标首字母', () => {
    assert.deepEqual(deriveNames('mall-h5'), {
      projectName: 'mall-h5',
      packageName: 'mall-h5',
      displayName: 'MallH5',
      themeKey: 'mall-h5-theme-mode',
      logoInitial: 'M',
    })
    assert.equal(deriveNames('mall_h5').displayName, 'MallH5')
    assert.equal(deriveNames('admin-h5-v2').displayName, 'AdminH5V2')
    assert.deepEqual(deriveNames('h5'), {
      projectName: 'h5',
      packageName: 'h5',
      displayName: 'H5',
      themeKey: 'h5-theme-mode',
      logoInitial: 'H',
    })
  })
})

// ---------------------------------------------------------------------------
// .gitignore 匹配
// ---------------------------------------------------------------------------

describe('.gitignore 匹配', () => {
  const rules = parseGitignore(
    [
      '# 注释',
      '',
      'node_modules',
      'dist/',
      '*.local',
      '.env.*.local',
      '/root-only.txt',
      'docs/*.md',
      '**/temp',
      '!keep.local',
    ].join('\n')
  )
  const cases = [
    ['node_modules', true, true],
    ['node_modules', false, true],
    ['a/node_modules', true, true],
    ['dist', true, true],
    ['dist', false, false],
    ['a/dist', true, true],
    ['src/app.ts', false, false],
    ['.env.development.local', false, true],
    ['a/.env.development.local', false, true],
    ['a/x.local', false, true],
    ['keep.local', false, false],
    ['a/keep.local', false, false],
    ['root-only.txt', false, true],
    ['a/root-only.txt', false, false],
    ['docs/README.md', false, true],
    ['docs/x/README.md', false, false],
    ['temp', true, true],
    ['a/b/temp', true, true],
  ]
  for (const [path, isDirectory, expected] of cases) {
    test(`${isDirectory ? '目录' : '文件'} ${path} → ${expected ? '忽略' : '保留'}`, () => {
      assert.equal(isIgnored(rules, path, isDirectory), expected)
    })
  }
})

// ---------------------------------------------------------------------------
// 模板快照
// ---------------------------------------------------------------------------

describe('模板快照', () => {
  test('不含被忽略或自动生成的文件，dotfiles 与技能锁文件齐全', () => {
    const { files, skipped } = collectTemplateFiles(TEMPLATE_DIR)
    assert.deepEqual(skipped, [], '模板目录里存在不应分发的条目')
    for (const path of [
      'node_modules',
      'dist',
      'coverage',
      'playwright-report',
      'test-results',
      'src/auto-imports.d.ts',
      'src/components.d.ts',
    ]) {
      assert.equal(existsSync(join(TEMPLATE_DIR, path)), false, `模板里不应有 ${path}`)
    }
    for (const required of [
      '.gitignore',
      '.env.development',
      '.env.example',
      '.env.production',
      '.prettierignore',
      '.prettierrc',
      '.agents/skills/vue-best-practices/SKILL.md',
      '.agents/skills/vue-best-practices/references/sfc.md',
      '.claude/rules/container-design.md',
      'skills-lock.json',
      'AGENTS.md',
      'public/favicon.ico',
      'public/mockServiceWorker.js',
    ]) {
      assert.ok(files.includes(required), `模板缺少 ${required}`)
    }
  })

  test('通用标识只出现在标识槽位或已登记的普通文案里', () => {
    for (const slot of SLOTS) {
      if (typeof slot.find !== 'string') assert.equal(slot.find.global, true, `槽位正则需要 g 标志：${slot.find}`)
    }

    const template = readTexts(TEMPLATE_DIR)
    const hits = key => SLOTS.filter(slot => slot.key === key).reduce((sum, slot) => sum + countMatches(template.get(slot.file), slot.find), 0)

    for (const slot of SLOTS) {
      assert.ok(countMatches(template.get(slot.file), slot.find) > 0, `槽位在模板里找不到：${slot.file}「${slot.find}」`)
    }
    for (const [file, prose] of PROSE_H5) {
      assert.equal(countMatches(template.get(file), prose), 1, `普通文案登记已失效：${file}「${prose}」`)
    }
    const unclassified = '模板里出现未归类的标识：请加入 index.mjs 的 SLOTS（项目标识）或本测试的 PROSE_H5（普通文案）'
    assert.equal(total(template, TOKEN.themeKey), hits('themeKey'), unclassified)
    assert.equal(total(template, TOKEN.packageName), hits('packageName'), unclassified)
    assert.equal(total(template, TOKEN.displayName), hits('displayName') + PROSE_H5.length, unclassified)

    const rendered = renderTemplate(deriveNames('mall-h5'))
    const texts = new Map([...rendered.files].map(([file, content]) => [file, content.toString('utf8')]))
    assert.equal(total(texts, TOKEN.themeKey), 0, '渲染后不应残留通用主题键')
    assert.equal(total(texts, TOKEN.packageName), 0, '渲染后不应残留通用包名')
    assert.equal(total(texts, TOKEN.displayName), PROSE_H5.length, '渲染后只剩普通文案里的 H5')
    for (const [file, prose] of PROSE_H5) {
      assert.equal(countMatches(texts.get(file), prose), 1, `普通文案被改写：${file}「${prose}」`)
    }
  })
})

// ---------------------------------------------------------------------------
// 命令行生成
// ---------------------------------------------------------------------------

describe('命令行生成', () => {
  const read = file => readFileSync(join(workDir, 'mall-h5', file), 'utf8')

  test('新项目：标识替换正确，普通文案保留，无旧标识残留', () => {
    const result = run(['mall-h5'])
    assert.equal(result.status, 0, result.stderr)

    assert.equal(JSON.parse(read('package.json')).name, 'mall-h5')
    assert.equal(read('index.html').match(/<title>(.*?)<\/title>/)[1], 'MallH5')
    assert.ok(read('README.md').includes('`mall-h5-theme-mode`'))
    for (const file of [
      'index.html',
      'src/shared/stores/theme.ts',
      'src/shared/stores/theme.spec.ts',
      'e2e/smoke.spec.ts',
      'e2e/toast-contrast.spec.ts',
      'e2e/vant-dark-contrast.spec.ts',
    ]) {
      assert.ok(read(file).includes(`'mall-h5-theme-mode'`), `${file} 应使用 mall-h5-theme-mode`)
    }
    assert.ok(read('AGENTS.md').startsWith('# MallH5 项目约定'), 'AGENTS.md 标题')
    assert.ok(read('README.md').startsWith('# MallH5\n'), 'README.md 标题')
    assert.ok(read('src/app/router.ts').includes('· MallH5`'), 'router.ts 标题栏名称')
    assert.ok(read('src/app/router.ts').includes("'MallH5'"), 'router.ts 默认标题')
    assert.ok(read('src/features/home/pages/HomePage.vue').includes("'MallH5 已准备就绪'"), '首页提示文案')
    assert.ok(read('src/shared/components/AppHeader.vue').includes('>MallH5</span>'), '页头展示名')
    assert.ok(read('src/shared/components/AppHeader.vue').includes('text-primary-foreground">M</span>'), '页头徽标首字母')
    assert.ok(read('e2e/toast-contrast.spec.ts').includes("'MallH5 已准备就绪'"), 'e2e 断言文案')

    for (const [file, prose] of PROSE_H5) {
      assert.ok(read(file).includes(prose), `普通文案应保留：${file}「${prose}」`)
    }
    const texts = readTexts(join(workDir, 'mall-h5'))
    for (const [file, text] of texts) {
      assert.doesNotMatch(text, /testh5/i, `${file} 残留 testh5`)
    }
    assert.equal(total(texts, TOKEN.themeKey), 0)
    assert.equal(total(texts, TOKEN.packageName), 0)
    assert.equal(total(texts, TOKEN.displayName), PROSE_H5.length)

    assert.match(result.stdout, /包名：mall-h5/)
    assert.match(result.stdout, /展示名：MallH5/)
    assert.match(result.stdout, /主题存储键：mall-h5-theme-mode/)
    assert.doesNotMatch(result.stdout, /清空/)
  })

  test('完整复制模板：文件清单一致，不涉及标识的文件逐字节相同', () => {
    assert.equal(run(['mall-h5']).status, 0)
    const { files } = collectTemplateFiles(TEMPLATE_DIR)
    const project = join(workDir, 'mall-h5')
    assert.deepEqual(listFiles(project), files)

    const slotFiles = new Set(SLOTS.map(slot => slot.file))
    for (const file of files.filter(file => !slotFiles.has(file))) {
      assert.ok(readFileSync(join(project, file)).equals(readFileSync(join(TEMPLATE_DIR, file))), `${file} 应逐字节相同`)
    }
    assert.ok(files.includes('public/favicon.ico'), '二进制文件也在模板里')
  })

  test('生成的项目不安装依赖、不初始化 Git，也不含被排除的文件', () => {
    assert.equal(run(['mall-h5']).status, 0)
    const entries = readdirSync(join(workDir, 'mall-h5'))
    for (const excluded of ['node_modules', '.git', 'dist', 'test-results']) {
      assert.equal(entries.includes(excluded), false, `不应有 ${excluded}`)
    }
    assert.equal(existsSync(join(workDir, 'mall-h5', 'src/auto-imports.d.ts')), false)
    assert.equal(existsSync(join(workDir, 'mall-h5', 'src/components.d.ts')), false)
  })

  test('目标目录已存在：非交互环境退出且不做任何改动', () => {
    const before = createStaleTarget()
    const result = run(['mall-h5'])
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, /目标目录已存在/)
    assert.match(result.stderr, /--force/)
    assert.equal(listTree(join(workDir, 'mall-h5')).join(), before.join())
    assert.equal(readFileSync(join(workDir, 'mall-h5', 'old/keep.txt'), 'utf8'), 'keep me')

    // 空目录同样算「已存在」，不默认往里写
    rmSync(join(workDir, 'mall-h5'), { recursive: true, force: true })
    mkdirSync(join(workDir, 'mall-h5'))
    const empty = run(['mall-h5'])
    assert.notEqual(empty.status, 0)
    assert.deepEqual(readdirSync(join(workDir, 'mall-h5')), [])
  })

  test('--force：清空旧内容后重建', () => {
    createStaleTarget()
    const result = run(['mall-h5', '--force'])
    assert.equal(result.status, 0, result.stderr)
    const project = join(workDir, 'mall-h5')
    assert.equal(existsSync(join(project, 'old')), false, '旧目录应被删除')
    assert.equal(JSON.parse(read('package.json')).name, 'mall-h5')
    assert.deepEqual(listFiles(project), collectTemplateFiles(TEMPLATE_DIR).files)
    assert.match(result.stdout, /原目录已清空并重建/)
  })

  test('目标路径是文件时拒绝生成，带 --force 也不删除', () => {
    writeFileSync(join(workDir, 'mall-h5'), 'not a directory')
    const result = run(['mall-h5', '--force'])
    assert.notEqual(result.status, 0)
    assert.match(result.stderr, /不是目录/)
    assert.equal(readFileSync(join(workDir, 'mall-h5'), 'utf8'), 'not a directory')
  })

  test('非法项目名：退出码非 0，且不产生任何文件', () => {
    for (const name of ['.', '..', '../escape', 'a/b', 'a\\b', 'Mall-H5', 'mall h5', 'con', '']) {
      const result = run([name])
      assert.notEqual(result.status, 0, JSON.stringify(name))
      assert.match(result.stderr, /项目名不合法/, JSON.stringify(name))
    }
    assert.deepEqual(readdirSync(workDir), [])
  })

  test('缺少项目名或参数未知时给出用法，不产生任何文件', () => {
    const missing = run([])
    assert.notEqual(missing.status, 0)
    assert.match(missing.stderr, /用法/)
    for (const args of [['mall-h5', '--forc'], ['mall-h5', 'shop-h5']]) {
      const result = run(args)
      assert.notEqual(result.status, 0, args.join(' '))
      assert.match(result.stderr, /未知参数|只能提供一个项目名/)
    }
    assert.deepEqual(readdirSync(workDir), [])
  })

  test('--help 退出码为 0，并说明覆盖规则与标识替换', () => {
    const result = run(['--help'])
    assert.equal(result.status, 0)
    assert.match(result.stdout, /--force/)
    assert.match(result.stdout, /非交互环境/)
    assert.match(result.stdout, /mall-h5-theme-mode/)
    assert.deepEqual(readdirSync(workDir), [])
  })
})

// ---------------------------------------------------------------------------
// 已有目录的确认
// ---------------------------------------------------------------------------

describe('已有目录的确认', () => {
  test('交互中回答 y：清空并重建', async () => {
    createStaleTarget()
    const { pending, stdout } = generateInteractively(['y\n'])
    const result = await pending
    assert.equal(result.replaced, true)
    assert.equal(existsSync(join(workDir, 'mall-h5', 'old')), false)
    assert.equal(JSON.parse(readFileSync(join(workDir, 'mall-h5', 'package.json'), 'utf8')).name, 'mall-h5')
    assert.match(stdout.text, /目标目录已存在/)
    assert.match(stdout.text, /无法恢复/)
  })

  test('交互中回答其他内容、直接回车或输入中断：取消，目录原样', async () => {
    for (const answers of [['\n'], ['n\n'], ['yes, but keep old files\n'], []]) {
      const before = createStaleTarget()
      const { pending } = generateInteractively(answers)
      await assert.rejects(pending, /已取消/, JSON.stringify(answers))
      assert.equal(listTree(join(workDir, 'mall-h5')).join(), before.join(), JSON.stringify(answers))
      assert.equal(readFileSync(join(workDir, 'mall-h5', 'old/keep.txt'), 'utf8'), 'keep me')
      rmSync(join(workDir, 'mall-h5'), { recursive: true, force: true })
    }
  })
})

// ---------------------------------------------------------------------------
// 模板防护
// ---------------------------------------------------------------------------

describe('模板防护', () => {
  /** 从指定模板目录生成；默认输出到 workDir，也可以把 cwd 换成模板目录本身。 */
  const generateFrom = (templateDir, { cwd = workDir, projectName = 'mall-h5', force = false } = {}) =>
    generate({ projectName, cwd, templateDir, force, stdout: new CollectStream(), stderr: new CollectStream() })

  test('模板目录被污染时，命中 .gitignore 的条目和自动生成的声明文件不会被复制', async () => {
    const templateDir = copyTemplate()
    for (const junk of [
      'node_modules/vue/index.js',
      'node_modules/.tmp/tsconfig.app.tsbuildinfo',
      'dist/index.html',
      'coverage/lcov.info',
      'src/auto-imports.d.ts',
      'src/components.d.ts',
      'app.local',
      '.env.development.local',
      'tsconfig.app.tsbuildinfo',
      '.DS_Store',
    ]) {
      writeFile(templateDir, junk, 'junk')
    }
    const stderr = new CollectStream()
    const result = await generate({ projectName: 'mall-h5', cwd: workDir, templateDir, stdout: new CollectStream(), stderr })

    assert.deepEqual(listFiles(join(workDir, 'mall-h5')), collectTemplateFiles(TEMPLATE_DIR).files)
    assert.deepEqual(
      [...result.skipped].sort(),
      [
        '.DS_Store',
        '.env.development.local',
        'app.local',
        'coverage',
        'dist',
        'node_modules',
        'src/auto-imports.d.ts',
        'src/components.d.ts',
        'tsconfig.app.tsbuildinfo',
      ]
    )
    assert.match(stderr.text, /警告.*node_modules/)
  })

  test('模板缺少登记的标识片段：报错并说明位置，不写盘', async () => {
    const templateDir = copyTemplate()
    const indexHtml = join(templateDir, 'index.html')
    writeFileSync(indexHtml, readFileSync(indexHtml, 'utf8').replace('<title>H5</title>', '<title>别的名字</title>'))

    await assert.rejects(generateFrom(templateDir), error => {
      assert.match(error.message, /SLOTS/)
      assert.match(error.message, /index\.html 中的「<title>H5<\/title>」/)
      return true
    })
    assert.equal(existsSync(join(workDir, 'mall-h5')), false)
  })

  test('目标目录与模板目录重叠时拒绝，模板不受影响', async () => {
    const templateDir = copyTemplate()
    const templateBefore = listTree(templateDir)

    // 在模板目录里生成：会污染模板
    await assert.rejects(generateFrom(templateDir, { cwd: templateDir, projectName: 'demo' }), /重叠/)
    // 以 template 为名生成到模板的父目录：加 --force 会连模板一起删掉
    await assert.rejects(generateFrom(templateDir, { projectName: 'template', force: true }), /重叠/)
    assert.equal(listTree(templateDir).join(), templateBefore.join())
    assert.deepEqual(readdirSync(workDir), ['template'])
  })

  test('模板文件是 CRLF 换行时替换同样生效，且不改动换行', async () => {
    const templateDir = copyTemplate()
    for (const file of ['README.md', 'AGENTS.md']) {
      const path = join(templateDir, file)
      writeFileSync(path, readFileSync(path, 'utf8').replace(/\n/g, '\r\n'))
    }
    await generateFrom(templateDir)
    assert.ok(readFileSync(join(workDir, 'mall-h5', 'README.md'), 'utf8').startsWith('# MallH5\r\n'))
    assert.ok(readFileSync(join(workDir, 'mall-h5', 'AGENTS.md'), 'utf8').startsWith('# MallH5 项目约定\r\n'))
  })
})
