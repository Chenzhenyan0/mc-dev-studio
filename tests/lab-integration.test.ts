import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, test } from 'vitest'
import { buildPack } from '../src/main/pack'
import { importPackFromPath, loadProjectFromFile, saveProjectToFile, writeFolderExport, writeZipExport } from '../src/main/services'
import { isDirty, useStudio } from '../src/renderer/src/store'
import { createLabDraft, LAB_LIMIT, LAB_TEMPLATES, templateFor } from '../src/shared/domain/lab'
import { createEmptyProject, createSampleProject, validateProject } from '../src/shared/domain/project'
import { parseProjectFile, serializeProject } from '../src/shared/domain/projectFile'
import { requireVersion, VERSIONS } from '../src/shared/minecraft/versions'

const get = useStudio.getState
const furnace = templateFor('smelting')!
afterEach(() => { useStudio.setState(useStudio.getInitialState(), true) })

test('模板标识唯一；各模板在声明的版本中可以保存、预览和导出，在其余版本中阻止导出', () => {
  expect(new Set(LAB_TEMPLATES.map(t => t.kind)).size).toBe(LAB_TEMPLATES.length)
  expect(LAB_TEMPLATES.some(t => t.group === '世界生成')).toBe(true)
  for (const t of LAB_TEMPLATES) {
    expect(VERSIONS.some(t.supports), t.kind).toBe(true)
    expect(t.guide.length).toBeGreaterThan(0)
    expect(new Set(t.fields.map(f => f.key)).size).toBe(t.fields.length)
  }
  for (const version of VERSIONS) {
    const project = createEmptyProject(version.id)
    const supported = LAB_TEMPLATES.filter(t => t.supports(version))
    project.lab = supported.map(t => createLabDraft(t, project))
    const reopened = parseProjectFile(serializeProject(project))
    expect(reopened).toEqual(project)
    const preview = validateProject(reopened)
    expect(preview.errors, version.id).toEqual([])
    const pack = buildPack(reopened)
    const outputs = preview.lab.flatMap(group => group.files)
    expect(pack.files.size).toBe(outputs.length + 1)
    for (const { path, json } of outputs) {
      expect(path).toMatch(/^data\/custom\/.+\.json$/)
      expect(pack.files.get(path)?.toString()).toBe(JSON.stringify(json, null, 2) + '\n')
    }
    const unsupported = LAB_TEMPLATES.filter(t => !t.supports(version))
    if (unsupported.length) {
      project.lab = unsupported.map(t => createLabDraft(t, project))
      expect(validateProject(project).errors.filter(i => i.code === 'lab-invalid')).toHaveLength(unsupported.length)
      expect(() => buildPack(project)).toThrow(/仅支持/)
    }
  }
})

test('兼容无 lab 的旧工程；未填完的表单能保存但不能导出，拒绝不兼容的项目结构', () => {
  const project = createSampleProject()
  expect(parseProjectFile(serializeProject(project))).not.toHaveProperty('lab')
  const draft = createLabDraft(furnace, project)
  draft.values[furnace.fields[0].key] = ''
  project.lab = [draft]
  expect(parseProjectFile(serializeProject(project))).toEqual(project)
  expect(() => buildPack(project)).toThrow(/请填写/)
  for (const lab of [
    [draft, draft], [{ ...draft, kind: 'future' }], [{ ...draft, values: {} }],
    [{ ...draft, values: { ...draft.values, extra: 'x' } }], [{ ...draft, path: 'extra.json' }],
    Array.from({ length: LAB_LIMIT + 1 }, (_, i) => ({ ...draft, id: `draft_${i}` }))
  ]) expect(() => parseProjectFile(JSON.stringify({ ...project, lab }))).toThrow()
})

test('普通配方、其他草稿、导入原件及其父子目录冲突都不允许覆盖', () => {
  const project = createSampleProject()
  const draft = createLabDraft(furnace, project)
  draft.name = project.recipes[0].name
  project.lab = [draft]
  expect(() => buildPack(project)).toThrow(/冲突/)
  draft.name = 'example'
  const second = createLabDraft(furnace, project)
  project.lab.push({ ...second, name: draft.name })
  expect(validateProject(project).lab.map(item => item.issues[0].code)).toEqual(['lab-collision', 'lab-collision'])
  project.lab.pop()
  for (const path of ['DATA/workshop/recipe/EXAMPLE.json', 'data/workshop/recipe', 'data/workshop/recipe/example.json/nested']) {
    project.imported = { sourcePath: 'pack', sourceName: 'pack', meta: { description: '' }, ownedRecipePaths: [], files: { [path]: 'e30=' }, skipped: [] }
    expect(() => buildPack(project)).toThrow(/冲突/)
  }
})

test('模板随工程保存；文件夹和 ZIP 回读按原字节保留模板，配方统计不漏算、不重复', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'studio-lab-'))
  try {
    const project = createSampleProject()
    const version = requireVersion(project.version)
    project.lab = LAB_TEMPLATES.filter(t => t.supports(version)).map(t => createLabDraft(t, project))
    const saved = await saveProjectToFile(project, join(dir, '模板.mcstudio'))
    expect(await loadProjectFromFile(saved.path)).toEqual(project)
    const expected = buildPack(project)
    const files = validateProject(project).lab.flatMap(item => item.files)
    expect(files.length).toBeGreaterThan(project.lab.length)
    const count = project.recipes.length + files.filter(f => f.path.startsWith('data/workshop/recipe/')).length
    expect(count).toBeGreaterThan(project.recipes.length)
    const folder = await writeFolderExport(dir, '模板', project)
    const zip = await writeZipExport(join(dir, '模板.zip'), project)
    for (const result of [folder, zip]) {
      expect(result.recipeCount).toBe(count)
      expect(result.fileCount).toBe(expected.files.size)
      const imported = await importPackFromPath(result.path)
      const again = buildPack(imported)
      for (const { path } of files) {
        expect(again.preservedPaths).toContain(path)
        expect(again.files.get(path)).toEqual(expected.files.get(path))
      }
    }
    project.lab[0].name = '../invalid'
    const before = await readdir(dir)
    await expect(writeFolderExport(dir, '不可写出', project)).rejects.toThrow(/校验/)
    await expect(writeZipExport(join(dir, '不可写出.zip'), project)).rejects.toThrow(/校验/)
    expect(await readdir(dir)).toEqual(before)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('仅含模板的工程打开即显示表单；切换、关闭、保存、删除相互隔离', () => {
  const project = createEmptyProject()
  const first = createLabDraft(furnace, project)
  project.lab = [first]
  const id = get().createInstance(project, { saved: true })
  expect(get().view).toBe('lab')
  expect(get().activeLabId).toBe(first.id)
  expect(isDirty(get())).toBe(false)
  get().addLab(furnace.kind)
  const second = get().activeLabId!
  expect(get().project.lab![1].name).not.toBe(first.name)
  get().updateLab(second, { name: 'new_name' })
  expect(isDirty(get())).toBe(true)
  get().markSaved('local.mcstudio', get().revision, '2026-12-30')
  const other = get().createInstance(createEmptyProject())
  expect(get().activeLabId).toBeNull()
  get().switchInstance(id)
  expect(get().view).toBe('lab')
  expect(get().activeLabId).toBe(second)
  expect(get().project.lab![1].name).toBe('new_name')
  expect(isDirty(get())).toBe(false)
  get().deleteLab(second)
  expect(get().activeLabId).toBe(first.id)
  get().switchInstance(other)
  get().closeInstance(other)
  expect(get().activeLabId).toBe(first.id)
  get().deleteLab(first.id)
  expect(get().project.lab).toBeUndefined()
  expect(get().activeLabId).toBeNull()
})

test('命名空间重命名区分标签与固定选项，保留未填完的长字段以便工程重开', () => {
  const project = createEmptyProject('1.21.11')
  project.namespaces = ['minecraft']
  const structure = createLabDraft(templateFor('jigsaw')!, project)
  const dimension = createLabDraft(templateFor('dimension')!, project)
  structure.values.biomes = '#minecraft:is_overworld'
  structure.values.location = 'minecraft:' + 'x'.repeat(246)
  project.lab = [structure, dimension]
  get().createInstance(project)
  expect(get().renameNamespace('minecraft', 'my_new_namespace').ok).toBe(true)
  const reopened = parseProjectFile(serializeProject(get().project))
  expect(reopened.lab![0].values.biomes).toBe('#my_new_namespace:is_overworld')
  expect(reopened.lab![0].values.location).toBe(structure.values.location)
  expect(reopened.lab![1].values.settings).toBe('minecraft:overworld')
})

test('命名空间重命名联动模板路径及引用，仍在使用时不可删除', () => {
  const project = createEmptyProject()
  const draft = createLabDraft(furnace, project)
  const reference = furnace.fields.find(f => f.reference)!
  draft.values[reference.key] = 'custom:ore'
  project.lab = [draft]
  project.namespaces.push('other')
  get().createInstance(project)
  expect(get().deleteNamespace('custom').ok).toBe(false)
  expect(get().renameNamespace('custom', 'tools').ok).toBe(true)
  const renamed = get().project.lab![0]
  expect(renamed.namespace).toBe('tools')
  expect(renamed.values[reference.key]).toBe('tools:ore')
  expect(buildPack(get().project).files.has(`data/tools/recipe/${draft.name}.json`)).toBe(true)
})
