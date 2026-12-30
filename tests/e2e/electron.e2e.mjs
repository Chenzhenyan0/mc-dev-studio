import { _electron as electron } from 'playwright-core'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import JSZip from 'jszip'

const root = process.cwd()
const runDir = resolve('.cache', `e2e-${Date.now()}`)
const profile = join(runDir, 'profile')
const importFolder = join(runDir, '导入源', 'E2E 数据包')
const exportParent = join(runDir, '导出目录')
const moduleParent = join(runDir, '模块导出')
const projectFile = join(runDir, 'e2e-project.mcstudio')
const zipPath = join(runDir, 'e2e-export.zip')
const moduleZipPath = join(runDir, 'e2e-plugin.zip')
const texturePng = join(runDir, 'replace-texture.png')
const shots = join(runDir, 'screenshots')
for (const dir of [profile, importFolder, exportParent, moduleParent, shots]) mkdirSync(dir, { recursive: true })
copyFileSync(resolve('build/icon.png'), texturePng)

const aiRequests = []
const modelRequests = []
const aiServer = createServer((request, response) => {
  if (request.method === 'GET' && request.url === '/v1/models') {
    modelRequests.push({ auth: request.headers.authorization })
    response.writeHead(200, { 'content-type': 'application/json' })
    response.end(JSON.stringify({ object: 'list', data: [{ id: 'mock-model' }, { id: 'mock-model-2' }] }))
    return
  }
  if (request.method !== 'POST' || request.url !== '/v1/chat/completions') {
    response.writeHead(404, { 'content-type': 'application/json' })
    response.end('{"error":"not found"}')
    return
  }
  const chunks = []
  request.on('data', (chunk) => chunks.push(chunk))
  request.on('end', () => {
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    aiRequests.push({ auth: request.headers.authorization, body })
    const user = body.messages?.filter((message) => message.role === 'user').at(-1)?.content ?? ''
    const reply = /只回复 OK/.test(user) ? 'OK' : 'AI_E2E_OK 已读取当前工作区上下文。'
    response.writeHead(200, { 'content-type': 'application/json' })
    response.end(JSON.stringify({ model: 'mock-model', choices: [{ message: { content: reply } }], usage: { prompt_tokens: 10, completion_tokens: 4, total_tokens: 14 } }))
  })
})
await new Promise((resolveListen) => aiServer.listen(0, '127.0.0.1', resolveListen))
const aiPort = aiServer.address().port

// Fixture: a real 1.21.11 data pack with one editable modern recipe and one unknown file.
mkdirSync(join(importFolder, 'data', 'e2e', 'recipe'), { recursive: true })
writeFileSync(join(importFolder, 'pack.mcmeta'), JSON.stringify({
  pack: {
    description: '端到端导入测试包',
    pack_format: 94,
    min_format: [94, 1],
    max_format: [94, 1]
  }
}, null, 2) + '\n', 'utf8')
writeFileSync(join(importFolder, 'data', 'e2e', 'recipe', 'stone_button.json'), JSON.stringify({
  type: 'minecraft:crafting_shapeless',
  category: 'redstone',
  group: 'e2e',
  ingredients: ['minecraft:stone'],
  result: { id: 'minecraft:stone_button', count: 1 }
}, null, 2) + '\n', 'utf8')
writeFileSync(join(importFolder, 'data', 'e2e', 'custom.bin'), Buffer.from([0, 1, 2, 3, 254, 255]))

const env = { ...process.env }
delete env.ELECTRON_RUN_AS_NODE
env.MC_STUDIO_USER_DATA = profile
env.MC_STUDIO_MINECRAFT_DIR = resolve('C:/mc/.minecraft')
const executablePath = process.env.MC_E2E_EXE || undefined
const app = await electron.launch(executablePath
  ? { executablePath, args: [], cwd: root, env, timeout: 60000 }
  : { args: ['.'], cwd: root, env, timeout: 60000 })
let page
const consoleErrors = []
const pageErrors = []
const steps = []
const screenshot = async (name) => {
  await page.evaluate(() => {
    for (const button of document.querySelectorAll('.toast-close')) button.click()
  }).catch(() => undefined)
  await page.waitForTimeout(140)
  const path = join(shots, `${name}.png`)
  await page.screenshot({ path })
  return path
}
try {
  page = await app.firstWindow({ timeout: 60000 })
  page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()) })
  page.on('pageerror', (error) => pageErrors.push(error.message))
  page.setDefaultTimeout(25000)
  await page.waitForSelector('.app-shell')
  await page.waitForFunction(() => [...document.querySelectorAll('.item-glyph img')].some((img) => img.complete && img.naturalWidth > 1), { timeout: 30000 })
  assert.equal(await page.locator('.item-glyph-missing').count(), 0, '可见物品图标都应来自本机官方客户端真实材质')
  await page.locator('.asset-source-btn').click()
  await page.waitForSelector('#asset-source-title')
  assert.equal(await page.locator('.source-choice').count(), 2, '在线素材弹窗应提供官方源与镜像源两个选择')
  await screenshot('00-asset-source')
  await page.getByRole('button', { name: '取消' }).click()
  await page.waitForFunction(() => document.querySelector('.cm-content')?.textContent?.includes('minecraft:crafting_shaped'))
  assert.equal(await page.title(), 'MC Dev Studio · 一体化开发工坊')
  assert.match(await page.locator('body').innerText(), /紫晶工坊/)
  assert.match(await page.locator('body').innerText(), /离线物品库/)
  assert.equal(await page.locator('.asset-source-label').innerText(), '原版')
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, '页面不应出现横向溢出')
  steps.push('数据包首屏、原生物品纹理与 CodeMirror 实时 JSON 渲染通过')
  await screenshot('01-workspace-top')
  const checkWorkspace = async () => {
    const fits = await page.evaluate(() => {
      const body = document.querySelector('.workspace-scroll')
      const grid = document.querySelector('.craft-grid').getBoundingClientRect()
      const palette = document.querySelector('.palette').getBoundingClientRect()
      return body.scrollWidth <= body.clientWidth + 1 && grid.right < palette.left && palette.width > 200 &&
        palette.top < grid.bottom && palette.right <= body.getBoundingClientRect().right &&
        document.querySelector('.palette-list').clientHeight > 120
    })
    assert.equal(fits, true, '材料格和物品库应并排且可见')
  }
  await checkWorkspace()
  const importButton = page.locator('.top-actions button', { hasText: '导入数据包' })
  await importButton.click()
  await page.locator('#import-modal-title').waitFor()
  await page.keyboard.press('Shift+Tab')
  assert.ok(await page.evaluate(() => Boolean(document.activeElement?.closest('.modal-card'))))
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => document.activeElement?.textContent === '导入数据包')
  const tabs = page.locator('.lucian-tabs [role="tab"]')
  await tabs.first().press('ArrowRight')
  await page.waitForFunction(() => document.querySelector('.cm-content')?.textContent?.includes('pack_format'))
  await tabs.last().press('ArrowLeft')
  await page.waitForFunction(() => document.querySelector('.cm-content')?.textContent?.includes('minecraft:crafting_shaped'))
  const preview = page.locator('.preview-toggle')
  await preview.click()
  await page.locator('.preview-pane').waitFor({ state: 'hidden' })
  await checkWorkspace()
  await preview.click()
  await page.locator('.preview-pane').waitFor({ state: 'visible' })
  const search = page.locator('.recipe-filter input')
  const recipeCount = await page.locator('.recipe-item').count()
  await search.fill('no-such-recipe-053')
  await page.locator('.recipe-list-empty').waitFor()
  await search.press('Escape')
  assert.equal(await page.locator('.recipe-item').count(), recipeCount)
  const bounds = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getBounds())
  try {
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(1160, 700))
    await page.waitForFunction(() => innerWidth <= 1160)
    await checkWorkspace()
    await screenshot('01b-narrow')
  } finally {
    await app.evaluate(({ BrowserWindow }, previous) => BrowserWindow.getAllWindows()[0].setBounds(previous), bounds)
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const duration = await page.locator('.module-rail-highlight').evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration))
  assert.ok(duration < .001, '减少动态效果时应取消模块栏滑动')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  steps.push('工作台：最小窗口并排布局、预览折叠、筛选恢复与减少动态效果')

  await page.locator('.workspace-scroll').evaluate((element) => { element.scrollTop = element.scrollHeight })
  await page.waitForTimeout(180)
  await screenshot('02-workspace-result')
  await page.locator('.workspace-scroll').evaluate((element) => { element.scrollTop = 0 })

  await app.evaluate(({ dialog }, config) => {
    dialog.showOpenDialog = async (_window, options) => {
      const title = options?.title ?? ''
      const target = title.includes('PNG 物品贴图')
        ? config.texturePng
        : title.includes('工程导出的父文件夹')
          ? config.moduleParent
          : title.includes('父文件夹')
            ? config.exportParent
            : title.includes('打开 MC Dev Studio')
              ? config.projectFile
              : config.importFolder
      return { canceled: false, filePaths: [target] }
    }
    dialog.showSaveDialog = async (_window, options) => {
      const title = options?.title ?? ''
      const target = title.includes('导出工程 ZIP') ? config.moduleZipPath : title.includes('项目') ? config.projectFile : config.zipPath
      return { canceled: false, filePath: target }
    }
  }, { importFolder, exportParent, moduleParent, projectFile, zipPath, moduleZipPath, texturePng })

  // Data pack import / edit / save / open / version switch / namespace / export.
  await page.locator('.top-actions button', { hasText: '导入数据包' }).click()
  await page.locator('.import-option').filter({ hasText: '选择包含 pack.mcmeta 的文件夹' }).click()
  await page.waitForFunction(() => document.body.innerText.includes('已读取「E2E 数据包」'))
  assert.match(await page.locator('body').innerText(), /端到端导入测试包/)
  assert.equal(await page.locator('.recipe-item').count(), 1)
  assert.equal(await page.locator('.datapack-tab').count(), 2, '导入数据包应打开新的实例页签')
  await page.locator('.datapack-tab').first().locator('.datapack-tab-main').click()
  await page.waitForFunction(() => document.querySelectorAll('.recipe-item').length === 2)
  await page.locator('.datapack-tab').nth(1).locator('.datapack-tab-main').click()
  await page.waitForFunction(() => document.querySelectorAll('.recipe-item').length === 1)
  steps.push('数据包：导入文件夹、读取 pack.mcmeta、显示真实物品贴图并载入可编辑配方')
  await screenshot('03-imported-pack')

  await page.locator('.palette-search input').fill('钻石')
  await page.locator('.palette-item').first().click()
  await page.waitForFunction(() => document.querySelector('.cm-content')?.textContent?.includes('minecraft:diamond'))
  await page.locator('.top-actions button[title^="保存项目"]').click()
  await page.getByText('项目已保存', { exact: true }).waitFor()
  assert.equal(existsSync(projectFile), true)
  assert.match(readFileSync(projectFile, 'utf8'), /mc-dev-studio-project/)
  await page.locator('.top-actions button', { hasText: '导入数据包' }).click()
  await page.locator('.import-option').filter({ hasText: '.mcstudio 工程文件' }).click()
  await page.getByText('已导入工程', { exact: false }).waitFor()
  assert.equal(await page.locator('.datapack-tab').count(), 3, '导入工程文件应打开新的实例页签')
  steps.push('数据包：从工程文件导入并新增实例页签')

  await page.locator('.top-actions button[title="新建空白数据包项目"]').click()
  await page.getByText('从第一个合成配方开始', { exact: false }).waitFor()
  await page.locator('.top-actions button', { hasText: '打开项目' }).click()
  const discardAndOpen = page.getByRole('button', { name: '放弃修改并打开项目' })
  if (await discardAndOpen.isVisible().catch(() => false)) await discardAndOpen.click()
  await page.getByText('已打开项目', { exact: false }).waitFor()
  assert.match(await page.locator('.workspace-title h1').innerText(), /stone_button/)
  steps.push('数据包：物品搜索写入、项目保存、新建与重新打开')

  await page.locator('.side-nav .nav-item', { hasText: '数据包设置' }).click()
  await page.waitForSelector('#version-select')
  await page.locator('#version-select').selectOption('1.21.1')
  await page.locator('.lucian-tabs button', { hasText: 'pack.mcmeta' }).click()
  await page.waitForFunction(() => document.querySelector('.cm-content')?.textContent?.includes('"pack_format": 48'))
  await page.locator('#version-select').selectOption('1.21.11')
  await page.waitForFunction(() => document.querySelector('.cm-content')?.textContent?.includes('"pack_format": 94'))
  assert.match(await page.locator('body').innerText(), /陈真研（Chen_Zhenyan）/)
  await page.locator('.view-scroll').evaluate((element) => { element.scrollTop = element.scrollHeight })
  await page.waitForTimeout(180)
  await screenshot('04-settings-about')
  await page.locator('.side-nav .nav-item', { hasText: '命名空间' }).click()
  await page.locator('.namespace-create input').fill('e2e_tools')
  await page.locator('.namespace-form button[type="submit"]').click()
  await page.getByText('已添加命名空间 e2e_tools', { exact: false }).waitFor()

  // Function editor: create a .mcfunction, tag it for tick, and verify export contents.
  await page.locator('.side-nav .nav-item', { hasText: '函数与标签' }).click()
  await page.getByRole('button', { name: '新建函数' }).click()
  await page.waitForSelector('#function-name')
  await page.locator('#function-namespace').selectOption('e2e_tools')
  await page.locator('#function-name').fill('e2e_tick')
  await page.locator('#function-content').fill('# E2E 函数\nsay function-e2e\n')
  await page.getByRole('switch', { name: '每刻执行' }).click()
  await page.waitForFunction(() => document.body.innerText.includes('data/e2e_tools/function/e2e_tick.mcfunction'))
  await screenshot('05-function-editor')
  steps.push('数据包：新建函数、配置 tick 标签并随 ZIP 导出')

  await page.locator('.side-nav .nav-item', { hasText: '配方工作台' }).click()
  await page.locator('.top-actions button[title^="保存项目"]').click()
  await page.getByText('项目已保存', { exact: true }).waitFor()
  await page.locator('.preview-actions .btn', { hasText: '导出文件夹' }).click()
  await page.getByRole('button', { name: '选择父文件夹并导出' }).click()
  await page.getByText('数据包已成功导出', { exact: false }).waitFor()
  const exportedFolder = join(exportParent, 'E2E 数据包')
  assert.equal(existsSync(join(exportedFolder, 'pack.mcmeta')), true)
  assert.deepEqual([...readFileSync(join(exportedFolder, 'data', 'e2e', 'custom.bin'))], [0, 1, 2, 3, 254, 255])
  assert.equal(existsSync(join(exportedFolder, 'data', 'e2e_tools', 'function', 'e2e_tick.mcfunction')), true)
  assert.match(readFileSync(join(exportedFolder, 'data', 'e2e_tools', 'function', 'e2e_tick.mcfunction'), 'utf8'), /say function-e2e/)
  assert.deepEqual(JSON.parse(readFileSync(join(exportedFolder, 'data', 'minecraft', 'tags', 'function', 'tick.json'), 'utf8')).values, ['e2e_tools:e2e_tick'])
  await page.getByRole('button', { name: '继续编辑' }).click()
  await page.locator('.top-actions .top-btn.primary').click()
  await page.getByRole('button', { name: '选择保存位置并导出 ZIP' }).click()
  await page.getByText('数据包已成功导出', { exact: false }).waitFor()
  assert.equal(existsSync(zipPath), true)
  const zip = await JSZip.loadAsync(readFileSync(zipPath))
  assert.ok(zip.file('pack.mcmeta'))
  await page.getByRole('button', { name: '继续编辑' }).click()
  steps.push('数据包：版本/命名空间、文件夹与 ZIP 导出及二进制保留')

  const materialSearch = page.locator('.palette-search input')
  for (const [selector, name] of [['.craft-slot', '绿宝石'], ['.result-box', '钻石']]) {
    await materialSearch.fill(name)
    const item = page.locator('.palette-item').first()
    const id = await item.locator('.item-glyph').getAttribute('data-item-id')
    assert.ok(id)
    const target = page.locator(selector).first()
    await item.dragTo(target)
    await page.waitForFunction(({ selector, id }) => document.querySelector(selector)?.querySelector('.item-glyph')?.dataset.itemId === id, { selector, id })
  }
  steps.push('物品库：拖入合成格和产物格')

  // Planned modules stay unavailable.
  for (const label of ['资源包', '服务端插件', '模组']) {
    await page.locator('.module-rail-item', { hasText: label }).click()
    await page.waitForSelector('.planned-workspace')
    assert.match(await page.locator('.planned-workspace').innerText(), /规划中，暂不提供服务/)
  }
  await screenshot('10-planned-workspaces')
  steps.push('工作台状态：资源包 / 服务端插件 / 模组均显示“规划中，暂不提供服务”')

  // Extension workshop moved to the global module rail.
  await page.locator('.module-rail-item', { hasText: '扩展' }).click()
  await page.waitForSelector('.ext-grid')
  assert.match(await page.locator('.view-head h1').innerText(), /扩展工坊/)
  assert.match(await page.locator('body').innerText(), /规划中/)
  await screenshot('11-extensions')
  await page.getByRole('searchbox', { name: '搜索扩展' }).fill('AI')
  await page.getByRole('button', { name: '打开 AI 助手' }).click()
  await page.locator('.ai-workspace').waitFor()
  await page.locator('.module-rail-item', { hasText: '扩展' }).click()
  steps.push('扩展工坊：从数据包侧栏搬迁到左侧模块栏，可用与规划扩展可见')

  // AI assistant: configure against a local OpenAI-compatible mock and verify key isn't sent to renderer.
  await page.locator('.module-rail-item', { hasText: 'AI 助手' }).click()
  await page.waitForSelector('.ai-workspace')
  await page.locator('#ai-base-url').fill(`http://127.0.0.1:${aiPort}/v1`)
  await page.locator('#ai-model').fill('mock-model')
  await page.locator('#ai-api-key').fill('e2e-not-a-real-key')
  await page.getByRole('button', { name: '获取模型列表' }).click()
  await page.getByText('已获取 2 个模型', { exact: false }).waitFor()
  assert.equal(await page.locator('#ai-model').getAttribute('list'), null, '模型输入不应再使用原生 datalist 下拉')
  assert.equal(await page.locator('.model-picker .u429-o').count(), 2)
  await screenshot('12a-model-picker')
  await page.locator('.model-picker .u429-o', { hasText: 'mock-model-2' }).click()
  assert.equal(await page.locator('#ai-model').inputValue(), 'mock-model-2')
  assert.equal(modelRequests.length >= 1, true, '应至少请求一次 /v1/models')
  assert.equal(modelRequests[0].auth, 'Bearer e2e-not-a-real-key')
  await page.getByRole('button', { name: '保存并测试' }).click()
  await page.getByText('AI 连接成功', { exact: false }).waitFor()
  await page.locator('.ai-suggestions button', { hasText: '检查当前项目' }).click()
  await page.waitForFunction(() => document.body.innerText.includes('AI_E2E_OK'))
  assert.equal(aiRequests.length >= 2, true, '应至少发送连接测试和一次对话请求')
  assert.equal(aiRequests[0].auth, 'Bearer e2e-not-a-real-key')
  assert.equal(aiRequests.at(-1).body.messages.at(-1).role, 'user')
  assert.match(aiRequests.at(-1).body.messages.at(0).content, /MC Dev Studio/)
  await screenshot('12-ai-assistant')
  steps.push('AI 助手：使用本地 OpenAI 兼容 mock 验证 Base URL/API Key 保存、连接测试、上下文对话与凭据边界')

  assert.deepEqual(pageErrors, [], `页面异常：${pageErrors.join(' | ')}`)
  assert.deepEqual(consoleErrors, [], `控制台错误：${consoleErrors.join(' | ')}`)
  const report = {
    ok: true,
    title: await page.title(),
    steps,
    screenshots: shots,
    projectFile,
    exportedFolder,
    zipPath,
    resourceFolder: null,
    moduleZipPath: null,
    modFolder: null,
    aiRequests: aiRequests.length,
    modelRequests: modelRequests.length,
    consoleErrors,
    pageErrors
  }
  writeFileSync(join(runDir, 'report.json'), JSON.stringify(report, null, 2))
  console.log('E2E_PASS')
  console.log(JSON.stringify(report, null, 2))
  console.log('RUN_DIR', runDir)
} catch (error) {
  if (page) {
    try { await page.screenshot({ path: join(shots, 'e2e-failure.png') }) } catch { /* best effort */ }
  }
  const report = { ok: false, error: error?.stack || String(error), steps, consoleErrors, pageErrors, runDir }
  writeFileSync(join(runDir, 'report.json'), JSON.stringify(report, null, 2))
  console.error('E2E_FAIL', error)
  console.error('RUN_DIR', runDir)
  process.exitCode = 1
} finally {
  await app.close().catch(() => undefined)
  await new Promise((resolveClose) => aiServer.close(() => resolveClose(undefined)))
}
