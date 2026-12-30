import { expect, test } from 'vitest'
import { buildPack } from '../src/main/pack'
import { buildImportedProject } from '../src/main/importer'
import { createBlankFunction, createEmptyProject, projectFunctions, validateProject } from '../src/shared/domain/project'
import { parseProjectFile, serializeProject } from '../src/shared/domain/projectFile'
import type { Project } from '../src/shared/domain/types'

function functionProject(version = '1.21.11'): Project {
  const project = createEmptyProject(version)
  const fn = createBlankFunction('custom', [])
  fn.name = 'hello'
  fn.content = '# 加载时执行\nsay 欢迎！\n'
  fn.load = true
  project.functions = [fn]
  return project
}

test('1.21.11 函数写入 function 目录并生成 load 标签', () => {
  const project = functionProject()
  expect(validateProject(project).errors).toEqual([])
  const built = buildPack(project)
  expect(built.files.has('data/custom/function/hello.mcfunction')).toBe(true)
  expect(built.files.get('data/custom/function/hello.mcfunction')!.toString('utf8')).toBe('# 加载时执行\nsay 欢迎！\n')
  const tag = JSON.parse(built.files.get('data/minecraft/tags/function/load.json')!.toString('utf8'))
  expect(tag.values).toEqual(['custom:hello'])
  expect(built.files.has('data/minecraft/tags/function/tick.json')).toBe(false)
})

test('1.20.4 函数使用 functions 目录与 tags/functions', () => {
  const project = functionProject('1.20.4')
  const fn = projectFunctions(project)[0]
  fn.tick = true
  expect(validateProject(project).errors).toEqual([])
  const built = buildPack(project)
  expect(built.files.has('data/custom/functions/hello.mcfunction')).toBe(true)
  const tag = JSON.parse(built.files.get('data/minecraft/tags/functions/tick.json')!.toString('utf8'))
  expect(tag.values).toEqual(['custom:hello'])
})

test('函数校验拒绝前导斜杠与非法宏参数名', () => {
  const project = createEmptyProject('1.21.11')
  const fn = createBlankFunction('custom', [])
  fn.name = 'bad'
  fn.content = '/say 前导斜杠\n$say $(not-valid)\n'
  project.functions = [fn]
  const messages = validateProject(project).functionIssues[fn.id].map((issue) => issue.message)
  expect(messages.some((message) => message.includes('不能以 / 开头'))).toBe(true)
  expect(messages.some((message) => message.includes('宏参数'))).toBe(true)
})

test('重复函数路径被校验拦截', () => {
  const project = createEmptyProject('1.21.11')
  const a = createBlankFunction('custom', [])
  a.name = 'same'
  const b = createBlankFunction('custom', [])
  b.name = 'same'
  project.functions = [a, b]
  const messages = validateProject(project).errors.map((issue) => issue.message)
  expect(messages.some((message) => message.includes('函数保存路径重复'))).toBe(true)
})

test('tick 函数给出选择器与 NBT 优化提醒', () => {
  const project = createEmptyProject('1.21.11')
  const fn = createBlankFunction('custom', [])
  fn.name = 'tick_optimization'
  fn.tick = true
  fn.content = 'execute as @e run say hi\ndata modify entity @s Health set value 20\n'
  project.functions = [fn]
  const messages = validateProject(project).functionIssues[fn.id].map((issue) => issue.message)
  expect(messages.some((message) => message.includes('type= 限制'))).toBe(true)
  expect(messages.some((message) => message.includes('NBT'))).toBe(true)
})

test('导入函数与 load 标签，外部标签项原样合并', () => {
  const packMeta = JSON.stringify({ pack: { pack_format: 94, min_format: [94, 1], max_format: [94, 1], description: '函数包' } })
  const files = new Map<string, Buffer>([
    ['pack.mcmeta', Buffer.from(packMeta, 'utf8')],
    ['data/mypack/function/hello.mcfunction', Buffer.from('say hi\n', 'utf8')],
    ['data/minecraft/tags/function/load.json', Buffer.from(JSON.stringify({ values: ['mypack:hello', 'external:keep'] }), 'utf8')]
  ])
  const project = buildImportedProject(files, 'C:/fake/function-pack', '函数包')
  expect(project.functions).toHaveLength(1)
  expect(project.functions![0].load).toBe(true)
  expect(project.functions![0].content).toBe('say hi\n')
  expect(project.imported?.ownedFunctionPaths).toContain('data/minecraft/tags/function/load.json')
  expect(project.imported?.functionTagExtras?.load).toEqual(['external:keep'])
  const built = buildPack(project)
  const tag = JSON.parse(built.files.get('data/minecraft/tags/function/load.json')!.toString('utf8'))
  expect(tag.values).toEqual(['external:keep', 'mypack:hello'])
})

test('函数随项目文件往返保存', () => {
  const project = functionProject()
  const loaded = parseProjectFile(serializeProject(project))
  expect(projectFunctions(loaded)).toHaveLength(1)
  expect(projectFunctions(loaded)[0]).toMatchObject({ name: 'hello', load: true })
})
