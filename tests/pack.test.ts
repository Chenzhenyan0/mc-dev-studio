import { expect, test } from 'vitest'
import { buildPack, assertSafeTarget, packMeta } from '../src/main/pack'
import { sample } from '../src/core/recipe'

test('pack.mcmeta 使用目标版本的数据包格式号', () => {
  expect(packMeta('1.21.11', '我的数据包')).toEqual({
    pack: { description: '我的数据包', pack_format: 94, min_format: [94, 1], max_format: [94, 1] }
  })
  expect(packMeta('1.21.1', 'x')).toEqual({ pack: { description: 'x', pack_format: 48 } })
})

test('生成的数据包含 pack.mcmeta 与配方文件', () => {
  const files = buildPack({ version:'1.21.11', description:'测试包', recipes:[sample()] })
  expect(files.has('pack.mcmeta')).toBe(true)
  expect(files.has('data/workshop/recipe/amethyst_gift.json')).toBe(true)
  const meta = JSON.parse(files.get('pack.mcmeta')!.toString('utf8'))
  expect(meta.pack.pack_format).toBe(94)
  const recipe = JSON.parse(files.get('data/workshop/recipe/amethyst_gift.json')!.toString('utf8'))
  expect(recipe.type).toBe('minecraft:crafting_shapeless')
})

test('非法配方不会混入导出', () => {
  const bad = { ...sample(), result: 'nonexistent_item' }
  expect(() => buildPack({ version:'1.21.11', description:'x', recipes:[bad] })).toThrow()
})

test('目标目录已存在时拒绝覆盖', () => {
  expect(() => assertSafeTarget('C:/mc/开发2/exists', () => true)).toThrow()
  expect(() => assertSafeTarget('C:/mc/开发2/new', () => false)).not.toThrow()
})

test('Windows 设备名与非法字符被拒绝', () => {
  expect(() => assertSafeTarget('C:/mc/CON', () => false)).toThrow()
  expect(() => assertSafeTarget('C:/mc/a<b', () => false)).toThrow()
})
