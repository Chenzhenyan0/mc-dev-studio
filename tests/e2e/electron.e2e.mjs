import { _electron as electron } from 'playwright-core'
import assert from 'node:assert/strict'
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
  await page.waitForFunction(() => document.querySelector('.cm-content')?.textContent?.includes('minecraft:crafting_shaped'))
  assert.equal(await page.title(), 'MC Dev Studio · 一体化开发工坊')
  assert.match(await page.locator('body').innerText(), /紫晶工坊/)
  assert.match(await page.locator('body').innerText(), /离线物品库/)
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, '页面不应出现横向溢出')
  steps.push('数据包首屏、原生物品纹理与 CodeMirror 实时 JSON 渲染通过')
  await screenshot('01-workspace-top')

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
  steps.push('数据包：导入文件夹、读取 pack.mcmeta、显示真实物品贴图并载入可编辑配方')
  await screenshot('03-imported-pack')

  await page.locator('.palette-search input').fill('钻石')
  await page.locator('.palette-item').first().click()
  await page.waitForFunction(() => document.querySelector('.cm-content')?.textContent?.includes('minecraft:diamond'))
  await page.locator('.top-actions button[title^="保存项目"]').click()
  await page.getByText('项目已保存', { exact: true }).waitFor()
  assert.equal(existsSync(projectFile), true)
  assert.match(readFileSync(projectFile, 'utf8'), /mc-dev-studio-project/)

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
  await page.locator('.preview-tabs button', { hasText: 'pack.mcmeta' }).click()
  await page.waitForFunction(() => document.querySelector('.cm-content')?.textContent?.includes('"pack_format": 48'))
  await page.locator('#version-select').selectOption('1.21.11')
  await page.waitForFunction(() => document.querySelector('.cm-content')?.textContent?.includes('"pack_format": 94'))
  await page.locator('.side-nav .nav-item', { hasText: '命名空间' }).click()
  await page.locator('.namespace-create input').fill('e2e_tools')
  await page.locator('.namespace-form button[type="submit"]').click()
  await page.getByText('已添加命名空间 e2e_tools', { exact: false }).waitFor()

  await page.locator('.side-nav .nav-item', { hasText: '配方工作台' }).click()
  await page.locator('.top-actions button[title^="保存项目"]').click()
  await page.getByText('项目已保存', { exact: true }).waitFor()
  await page.locator('.preview-actions .btn', { hasText: '导出文件夹' }).click()
  await page.getByRole('button', { name: '选择父文件夹并导出' }).click()
  await page.getByText('数据包已成功导出', { exact: false }).waitFor()
  const exportedFolder = join(exportParent, 'E2E 数据包')
  assert.equal(existsSync(join(exportedFolder, 'pack.mcmeta')), true)
  assert.deepEqual([...readFileSync(join(exportedFolder, 'data', 'e2e', 'custom.bin'))], [0, 1, 2, 3, 254, 255])
  await page.getByRole('button', { name: '继续编辑' }).click()
  await page.locator('.top-actions .top-btn.primary').click()
  await page.getByRole('button', { name: '选择保存位置并导出 ZIP' }).click()
  await page.getByText('数据包已成功导出', { exact: false }).waitFor()
  assert.equal(existsSync(zipPath), true)
  const zip = await JSZip.loadAsync(readFileSync(zipPath))
  assert.ok(zip.file('pack.mcmeta'))
  await page.getByRole('button', { name: '继续编辑' }).click()
  steps.push('数据包：版本/命名空间、文件夹与 ZIP 导出及二进制保留')

  // Resource pack module: use real vanilla texture, replace with a PNG, export folder.
  await page.locator('.module-rail-item', { hasText: '资源包' }).click()
  await page.waitForSelector('.texture-search input')
  await page.waitForSelector('.asset-status-pill.ready')
  await page.locator('.texture-search input').fill('diamond_sword')
  await page.waitForSelector('.texture-suggest > button')
  await page.locator('.texture-suggest > button').first().click()
  await page.waitForSelector('.texture-row')
  assert.equal(await page.locator('.module-file').count(), 5)
  await page.getByRole('button', { name: '替换 PNG' }).click()
  await page.waitForFunction(() => document.body.innerText.includes('贴图已替换'))
  assert.equal(await page.locator('.texture-after img').count(), 1)
  await screenshot('09-resource-pack')
  await page.locator('.module-export-actions .btn', { hasText: '导出资源包文件夹' }).click()
  await page.getByRole('button', { name: '选择父文件夹并导出' }).click()
  await page.getByText('工程已成功导出', { exact: false }).waitFor()
  const resourceFolder = join(moduleParent, '我的资源包')
  const resourceMeta = JSON.parse(readFileSync(join(resourceFolder, 'pack.mcmeta'), 'utf8'))
  assert.equal(resourceMeta.pack.pack_format, 75)
  assert.equal(existsSync(join(resourceFolder, 'assets', 'minecraft', 'items', 'diamond_sword.json')), true)
  assert.equal(existsSync(join(resourceFolder, 'assets', 'custom', 'textures', 'item', 'diamond_sword.png')), true)
  await page.getByRole('button', { name: '继续编辑' }).click()
  steps.push('资源包：读取原版钻石剑贴图、替换 PNG、导出含 items 定义与自定义贴图的资源包')

  // Plugin module: export a complete Paper project as ZIP.
  await page.locator('.module-rail-item', { hasText: '服务端插件' }).click()
  await page.waitForSelector('.platform-option')
  assert.match(await page.locator('.main-column').innerText(), /io.papermc.paper:paper-api:1.21.11-R0.1-SNAPSHOT/)
  assert.match(await page.locator('.module-file-list').innerText(), /plugin.yml/)
  await screenshot('10-plugin')
  await page.locator('.top-actions .top-btn.primary').click()
  await page.getByRole('button', { name: '选择保存位置并导出 ZIP' }).click()
  await page.getByText('工程已成功导出', { exact: false }).waitFor()
  assert.equal(existsSync(moduleZipPath), true)
  const pluginZip = await JSZip.loadAsync(readFileSync(moduleZipPath))
  assert.ok(pluginZip.file('build.gradle'))
  assert.ok(pluginZip.file('src/main/resources/plugin.yml'))
  assert.ok(pluginZip.file('src/main/java/com/example/firstplugin/FirstPlugin.java'))
  await page.getByRole('button', { name: '继续编辑' }).click()
  steps.push('服务端插件：生成 Paper Gradle 工程、plugin.yml、主类与命令并导出 ZIP')

  // Mod module: all four loaders visible, switch Forge and export folder.
  await page.locator('.module-rail-item', { hasText: '模组' }).click()
  await page.waitForSelector('.loader-option')
  assert.equal(await page.locator('.loader-option').count(), 4)
  for (const loader of ['Fabric', 'Forge', 'NeoForge', 'Quilt']) {
    assert.match(await page.locator('.loader-grid').innerText(), new RegExp(loader))
  }
  await page.locator('.loader-option').nth(1).click()
  await page.waitForFunction(() => document.querySelector('.main-column')?.innerText.includes('META-INF/mods.toml'))
  assert.match(await page.locator('.module-file-list').innerText(), /mods\.toml/)
  assert.match(await page.locator('.module-file-list').innerText(), /ExampleMod\.java/)
  await screenshot('11-mod-forge')
  await page.locator('.module-export-actions .btn', { hasText: '导出模组文件夹' }).click()
  await page.getByRole('button', { name: '选择父文件夹并导出' }).click()
  await page.getByText('工程已成功导出', { exact: false }).waitFor()
  const modFolder = join(moduleParent, 'examplemod')
  assert.equal(existsSync(join(modFolder, 'build.gradle')), true)
  assert.equal(existsSync(join(modFolder, 'src', 'main', 'resources', 'META-INF', 'mods.toml')), true)
  assert.equal(existsSync(join(modFolder, 'src', 'main', 'java', 'com', 'example', 'examplemod', 'ExampleMod.java')), true)
  await page.getByRole('button', { name: '继续编辑' }).click()
  steps.push('模组：显示 Fabric/Forge/NeoForge/Quilt 四加载器，生成 Forge 工程文件夹并回读元数据/主类')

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
    resourceFolder,
    moduleZipPath,
    modFolder,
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
}
