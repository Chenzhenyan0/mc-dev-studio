import { expect, test } from 'vitest'
import { createBlankRecipe, createSampleProject, duplicateRecipeDraft, preservedFilePaths, validateProject } from '../src/shared/domain/project'
import { validateNamespace, validateProjectName, validateRecipeName, recipePath, slugifyFileStem } from '../src/shared/domain/paths'
import { parseProjectFile, serializeProject } from '../src/shared/domain/projectFile'
import type { Project } from '../src/shared/domain/types'
import { PLUGIN_SCAFFOLD_OUTPUT_BOUNDARY } from '../src/shared/extensions/plugin'
import { AVAILABLE_EXTENSIONS, EXTENSIONS, PLANNED_EXTENSIONS } from '../src/shared/extensions/registry'

test('命名空间、配方名与项目名规则拒绝 Windows 危险名称', () => {
  expect(validateNamespace('sky_tools')).toBeNull()
  expect(validateNamespace('Bad')).toMatch(/小写/)
  expect(validateNamespace('CON')).toMatch(/保留/)
  expect(validateNamespace('a.')).toMatch(/点结尾/)
  expect(validateRecipeName('tools/spare_pickaxe')).toBeNull()
  expect(validateRecipeName('a//b')).toMatch(/连续/)
  expect(validateRecipeName('../a')).toMatch(/不能是/)
  expect(validateRecipeName('a/AUX')).toMatch(/保留/)
  expect(validateProjectName('紫晶工坊')).toBeNull()
  expect(validateProjectName('a/b')).toMatch(/不能包含/)
  expect(validateProjectName('NUL')).toMatch(/保留/)
  expect(slugifyFileStem('my:pack?')).toBe('my-pack-')
})

test('新建配方会避开同命名空间内重名', () => {
  const project = createSampleProject()
  const recipe = createBlankRecipe('workshop', project.recipes)
  expect(recipe.name).toBe('new_recipe')
  recipe.name = 'amethyst_golden_apple'
  const second = createBlankRecipe('workshop', [...project.recipes, recipe])
  expect(second.name).toBe('new_recipe')
  const duplicated = duplicateRecipeDraft(project.recipes[0], project.recipes)
  expect(duplicated.name.endsWith('_copy')).toBe(true)
  expect(duplicated.sourcePath).toBeUndefined()
})

test('重复导出路径被项目校验拦截', () => {
  const project = createSampleProject()
  project.recipes[1].name = project.recipes[0].name
  project.recipes[1].namespace = project.recipes[0].namespace
  const validation = validateProject(project)
  expect(validation.errors.some((issue) => issue.code === 'duplicate-path')).toBe(true)
})

test('命名空间未登记时阻止导出并给出中文指引', () => {
  const project = createSampleProject()
  project.namespaces = ['other']
  const validation = validateProject(project)
  expect(validation.errors.some((issue) => issue.code === 'namespace-unmanaged')).toBe(true)
  expect(validation.errors.find((issue) => issue.code === 'namespace-unmanaged')?.message).toContain('命名空间')
})

test('导入包中未编辑的原文件与新建配方路径冲突时阻止覆盖', () => {
  const project: Project = {
    ...createSampleProject(),
    imported: {
      sourcePath: 'C:/pack',
      sourceName: 'pack',
      meta: { packFormat: 94, description: 'x' },
      ownedRecipePaths: [],
      files: {
        'pack.mcmeta': Buffer.from('{"pack":{"pack_format":94,"description":"x"}}').toString('base64'),
        'data/workshop/recipe/protected.json': Buffer.from('{}').toString('base64')
      },
      skipped: []
    }
  }
  project.recipes[0].name = 'protected'
  const validation = validateProject(project)
  expect(validation.errors.some((issue) => issue.code === 'preserved-collision')).toBe(true)
})

test('项目文件对外部字段与损坏 base64 拒绝', () => {
  const project = createSampleProject()
  const strict = { ...project, extra: true }
  expect(() => parseProjectFile(JSON.stringify(strict))).toThrow(/字段/)
  const badBase64 = { ...project, imported: { sourcePath: 'x', sourceName: 'x', meta: { description: '' }, files: { 'pack.mcmeta': '!!!' }, ownedRecipePaths: [], skipped: [] } }
  expect(() => parseProjectFile(JSON.stringify(badBase64))).toThrow(/pack\.mcmeta|损坏/)
})

test('项目序列化不丢字段', () => {
  const project = createSampleProject()
  const parsed = parseProjectFile(serializeProject(project))
  expect(parsed).toEqual(project)
  expect(preservedFilePaths(project)).toEqual([])
})

test('数据包工作台与函数编辑器已注册为可用扩展，其他工作台仍为规划中', () => {
  expect(PLUGIN_SCAFFOLD_OUTPUT_BOUNDARY).toContain('src/main/resources/plugin.yml')
  expect(PLUGIN_SCAFFOLD_OUTPUT_BOUNDARY).toContain('src/main/java/<package>/<MainClass>.java')
  expect(AVAILABLE_EXTENSIONS.map((item) => item.id)).toEqual(expect.arrayContaining([
    'data-pack.recipes', 'data-pack.function'
  ]))
  expect(EXTENSIONS.find((item) => item.id === 'server-plugin.paper-scaffold')?.status).toBe('planned')
  expect(EXTENSIONS.find((item) => item.id === 'resource-pack.editor')?.status).toBe('planned')
  expect(EXTENSIONS.find((item) => item.id === 'mod.multiloader')?.status).toBe('planned')
  expect(EXTENSIONS.find((item) => item.id === 'data-pack.function')?.status).toBe('available')
  expect(AVAILABLE_EXTENSIONS.find((item) => item.id === 'data-pack.recipe-types')?.entry).toBe('lab')
  expect(PLANNED_EXTENSIONS.length).toBeGreaterThanOrEqual(5)
})

test('配方路径始终为 data/<ns>/recipe/<name>.json', () => {
  expect(recipePath('my_pack', 'tools/spare')).toBe('data/my_pack/recipe/tools/spare.json')
})
