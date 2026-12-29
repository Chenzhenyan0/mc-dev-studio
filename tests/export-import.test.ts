import { expect, test } from 'vitest'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import JSZip from 'jszip'
import { buildPack } from '../src/main/pack'
import { buildImportedProject, normalizePackEntries } from '../src/main/importer'
import { importPackFromPath, loadProjectFromFile, saveProjectToFile, writeFolderExport, writeZipExport } from '../src/main/services'
import { createSampleProject } from '../src/shared/domain/project'
import { validateProject } from '../src/shared/domain/project'
import { parseProjectFile, serializeProject } from '../src/shared/domain/projectFile'
import { readFolder, readZip } from '../src/main/archive'

function tempDir(prefix = 'mcstudio-test-'): string {
  return mkdtempSync(join(tmpdir(), prefix))
}

test('样例项目校验通过且 buildPack 包含 pack.mcmeta 与两个配方', () => {
  const project = createSampleProject('1.21.11')
  expect(validateProject(project).errors).toEqual([])
  const built = buildPack(project)
  expect([...built.files.keys()].sort()).toEqual([
    'data/workshop/recipe/amethyst_golden_apple.json',
    'data/workshop/recipe/gold_block_compact.json',
    'pack.mcmeta'
  ])
  const meta = JSON.parse(built.files.get('pack.mcmeta')!.toString('utf8'))
  expect(meta.pack).toEqual({ description: '紫水晶与金苹果的离线示例数据包', pack_format: 94, min_format: [94, 1], max_format: [94, 1] })
  const recipe = JSON.parse(built.files.get('data/workshop/recipe/amethyst_golden_apple.json')!.toString('utf8'))
  expect(recipe.type).toBe('minecraft:crafting_shaped')
})

test('1.13 导出使用旧版 recipes 目录与 pack_format 4', () => {
  const project = createSampleProject('1.13.2')
  project.recipes = [{
    ...project.recipes[0],
    slots: ['minecraft:gold_ingot', 'minecraft:gold_ingot', 'minecraft:gold_ingot', 'minecraft:gold_ingot', 'minecraft:apple', 'minecraft:gold_ingot', 'minecraft:gold_ingot', 'minecraft:gold_ingot', 'minecraft:gold_ingot'],
    result: 'minecraft:golden_apple',
    count: 1
  }]
  const built = buildPack(project)
  expect([...built.files.keys()]).toEqual([
    'pack.mcmeta',
    'data/workshop/recipes/amethyst_golden_apple.json'
  ])
  const meta = JSON.parse(built.files.get('pack.mcmeta')!.toString('utf8'))
  expect(meta.pack).toEqual({ description: '紫水晶与金苹果的离线示例数据包', pack_format: 4 })
  const recipe = JSON.parse(built.files.get('data/workshop/recipes/amethyst_golden_apple.json')!.toString('utf8'))
  expect(recipe.result).toEqual({ item: 'minecraft:golden_apple', count: 1 })
  expect(recipe.category).toBeUndefined()
})

test('导出到含中文与空格的父目录并可重新导入', async () => {
  const parent = tempDir('mcstudio-导出-')
  try {
    const project = createSampleProject('1.21.11')
    const result = await writeFolderExport(parent, '我的数据包', project)
    expect(result.ok).toBe(true)
    expect(result.fileCount).toBe(3)
    expect(readFileSync(join(result.path, 'pack.mcmeta'), 'utf8')).toContain('94')
    const files = await readFolder(result.path)
    const imported = buildImportedProject(files, result.path, '我的数据包')
    expect(imported.version).toBe('1.21.11')
    expect(imported.recipes).toHaveLength(2)
    expect(imported.imported?.files['pack.mcmeta']).toBeTruthy()
  } finally {
    rmSync(parent, { recursive: true, force: true })
  }
})

test('导出文件夹拒绝覆盖已存在的目标', async () => {
  const parent = tempDir('mcstudio-no-overwrite-')
  try {
    const project = createSampleProject('1.21.11')
    await writeFolderExport(parent, '同名数据包', project)
    await expect(writeFolderExport(parent, '同名数据包', project)).rejects.toThrow(/已存在/)
  } finally {
    rmSync(parent, { recursive: true, force: true })
  }
})

test('导出 ZIP 后可从 ZIP 读取并识别版本', async () => {
  const parent = tempDir('mcstudio-zip-')
  try {
    const target = join(parent, '测试 数据包.zip')
    const project = createSampleProject('1.21.11')
    const result = await writeZipExport(target, project)
    expect(result.fileCount).toBe(3)
    const files = await readZip(readFileSync(target))
    expect(files.has('pack.mcmeta')).toBe(true)
    expect(files.has('data/workshop/recipe/gold_block_compact.json')).toBe(true)
  } finally {
    rmSync(parent, { recursive: true, force: true })
  }
})

test('项目文件往返保存与读取', async () => {
  const parent = tempDir('mcstudio-project-')
  try {
    const project = createSampleProject('1.21.11')
    project.name = '测试 项目'
    const saved = await saveProjectToFile(project, join(parent, '测试.mcstudio'))
    expect(readFileSync(saved.path, 'utf8')).toBe(serializeProject(project))
    const loaded = await loadProjectFromFile(saved.path)
    expect(loaded).toEqual(project)
  } finally {
    rmSync(parent, { recursive: true, force: true })
  }
})

test('导入后编辑并另存时，未知文件逐字节保留，原配方路径不重复', async () => {
  const source = tempDir('mcstudio-src-')
  const outputParent = tempDir('mcstudio-out-')
  try {
    mkdirSync(join(source, 'data', 'mypack', 'recipe'), { recursive: true })
    mkdirSync(join(source, 'data', 'mypack', 'function'), { recursive: true })
    writeFileSync(join(source, 'pack.mcmeta'), JSON.stringify({ pack: { pack_format: 94, min_format: [94, 1], max_format: [94, 1], description: '原包' } }))
    writeFileSync(join(source, 'data', 'mypack', 'recipe', 'old.json'), JSON.stringify({
      type: 'minecraft:crafting_shapeless', ingredients: ['minecraft:stick'], result: { id: 'minecraft:torch', count: 4 }
    }))
    const unknown = Buffer.from([0, 1, 2, 3, 255, 254])
    writeFileSync(join(source, 'data', 'mypack', 'function', 'unknown.bin'), unknown)
    writeFileSync(join(source, 'data', 'mypack', 'function', 'tick.mcfunction'), 'say hi\n')

    const project = await importPackFromPath(source)
    expect(project.imported?.skipped).toEqual([])
    expect(project.recipes).toHaveLength(1)
    project.recipes[0].count = 8
    project.description = '新描述'

    const result = await writeFolderExport(outputParent, '另存 包', project)
    expect([...readFileSync(join(result.path, 'data', 'mypack', 'function', 'unknown.bin'))]).toEqual([...unknown])
    expect(readFileSync(join(result.path, 'data', 'mypack', 'function', 'tick.mcfunction'), 'utf8')).toBe('say hi\n')
    const generated = JSON.parse(readFileSync(join(result.path, 'data', 'mypack', 'recipe', 'old.json'), 'utf8'))
    expect(generated.result.count).toBe(8)
    const meta = JSON.parse(readFileSync(join(result.path, 'pack.mcmeta'), 'utf8'))
    expect(meta.pack.description).toBe('新描述')
  } finally {
    rmSync(source, { recursive: true, force: true })
    rmSync(outputParent, { recursive: true, force: true })
  }
})

test('导入 ZIP 外层单文件夹时可自动解包', async () => {
  const zip = new JSZip()
  zip.file('外层目录/pack.mcmeta', JSON.stringify({ pack: { pack_format: 48, description: '包装层' } }))
  zip.file('外层目录/data/ns/recipe/a.json', JSON.stringify({
    type: 'minecraft:crafting_shaped',
    pattern: ['A'],
    key: { A: { item: 'minecraft:stone' } },
    result: { id: 'minecraft:stone_button', count: 1 }
  }))
  const files = await readZip(await zip.generateAsync({ type: 'nodebuffer' }))
  const normalized = normalizePackEntries(files)
  expect(normalized.has('pack.mcmeta')).toBe(true)
  expect(normalized.has('data/ns/recipe/a.json')).toBe(true)
  const project = buildImportedProject(files, 'C:/fake/pack.zip', '包装层')
  expect(project.recipes[0].kind).toBe('shaped')
  expect(project.version).toBe('1.21.1')
})

test('拒绝不支持的格式号，不生成半成品项目', async () => {
  const parent = tempDir('mcstudio-unsupported-')
  try {
    mkdirSync(parent, { recursive: true })
    writeFileSync(join(parent, 'pack.mcmeta'), JSON.stringify({ pack: { pack_format: 999, description: '未来版本' } }))
    await expect(importPackFromPath(parent)).rejects.toThrow(/不在当前支持/)
  } finally {
    rmSync(parent, { recursive: true, force: true })
  }
})

test('parseProjectFile 拒绝损坏 JSON 与重复配方 id', () => {
  expect(() => parseProjectFile('{bad')).toThrow(/JSON/)
  const project = createSampleProject('1.21.11')
  const duplicate = { ...project, recipes: [project.recipes[0], { ...project.recipes[0] }] }
  expect(() => parseProjectFile(JSON.stringify(duplicate))).toThrow(/重复的配方标识/)
})
