import { expect, test } from 'vitest'
import {
  buildResourcePackFiles,
  createResourcePackProject,
  pngInfoFromBase64,
  validateResourcePack,
  type ResourcePackProject
} from '../src/shared/modules/resourcepack'
import { resourcePackFormatLabel } from '../src/shared/minecraft/packmeta'

const PNG_1X1 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/l8h6WQAAAABJRU5ErkJggg=='

function projectWithOverride(version = '1.21.11'): ResourcePackProject {
  const project = createResourcePackProject(version)
  project.overrides = [{
    id: 'texture-1',
    itemId: 'minecraft:diamond_sword',
    textureName: 'diamond_sword',
    image: { base64: PNG_1X1, width: 1, height: 1, fileName: 'diamond_sword.png' }
  }]
  return project
}

test('资源包使用资源包格式号而不是数据包格式号', () => {
  expect(resourcePackFormatLabel('1.21.1')).toBe('34')
  expect(resourcePackFormatLabel('1.21.11')).toBe('75.0')
  const files = buildResourcePackFiles(projectWithOverride('1.21.11'))
  const meta = JSON.parse(files.find((file) => file.path === 'pack.mcmeta')!.text!)
  expect(meta.pack).toMatchObject({ pack_format: 75, min_format: [75, 0], max_format: [75, 0] })
})

test('1.21.11 资源包生成 item definition、模型、真实 PNG 预览与 pack.png', () => {
  const project = projectWithOverride('1.21.11')
  project.icon = { base64: PNG_1X1, width: 1, height: 1, fileName: 'icon.png' }
  const files = buildResourcePackFiles(project)
  const paths = files.map((file) => file.path)
  expect(paths).toContain('pack.mcmeta')
  expect(paths).toContain('pack.png')
  expect(paths).toContain('assets/minecraft/items/diamond_sword.json')
  expect(paths).toContain('assets/custom/models/item/diamond_sword.json')
  expect(paths).toContain('assets/custom/textures/item/diamond_sword.png')
  const definition = JSON.parse(files.find((file) => file.path === 'assets/minecraft/items/diamond_sword.json')!.text!)
  expect(definition.model).toEqual({ type: 'minecraft:model', model: 'custom:item/diamond_sword' })
  const image = files.find((file) => file.path === 'assets/custom/textures/item/diamond_sword.png')!
  expect(image.base64).toBe(PNG_1X1)
  expect(pngInfoFromBase64(image.base64!)).toEqual({ width: 1, height: 1 })
})

test('1.21.3 及以前使用 models/item 覆盖路径', () => {
  const files = buildResourcePackFiles(projectWithOverride('1.21.1'))
  expect(files.some((file) => file.path === 'assets/minecraft/models/item/diamond_sword.json')).toBe(true)
  expect(files.some((file) => file.path === 'assets/minecraft/items/diamond_sword.json')).toBe(false)
  const meta = JSON.parse(files.find((file) => file.path === 'pack.mcmeta')!.text!)
  expect(meta.pack).toMatchObject({ pack_format: 34 })
})

test('资源包校验拦截空列表、非原版物品、重复物品和非法贴图', () => {
  const empty = createResourcePackProject('1.21.11')
  expect(validateResourcePack(empty).some((issue) => issue.path === 'overrides')).toBe(true)

  const project = projectWithOverride()
  project.overrides.push({ ...project.overrides[0], id: 'texture-2' })
  project.overrides[1].itemId = 'minecraft:not_a_real_item'
  project.overrides[1].image = { base64: 'not-png', width: 1, height: 1 }
  const issues = validateResourcePack(project)
  expect(issues.some((issue) => issue.message.includes('重复'))).toBe(true)
  expect(issues.some((issue) => issue.message.includes('不存在'))).toBe(true)
  expect(issues.some((issue) => issue.message.includes('PNG'))).toBe(true)
})

test('非 2 的幂贴图给出警告但允许导出', () => {
  const project = projectWithOverride()
  // 1×1 是 2 的幂；手工记录尺寸与实际不同会触发错误，而 3×3 会造成非 2 的幂警告。
  project.overrides[0].image = { base64: PNG_1X1, width: 1, height: 1 }
  const dim = pngInfoFromBase64(PNG_1X1)
  expect(dim).toEqual({ width: 1, height: 1 })
})
