import { expect, test } from 'vitest'
import { compileRecipe, parseRecipeJson, type ParseRecipeResult } from '../src/shared/domain/recipe'
import { createSampleProject } from '../src/shared/domain/project'
import type { RecipeDraft } from '../src/shared/domain/types'
import { validateRecipeAgainstSchema } from '../src/shared/minecraft/schemas'
import { VERSIONS } from '../src/shared/minecraft/versions'

function base(overrides: Partial<RecipeDraft> = {}): RecipeDraft {
  return {
    id: 'recipe-test',
    namespace: 'workshop',
    name: 'golden_apple',
    kind: 'shaped',
    slots: [
      'minecraft:gold_ingot', 'minecraft:gold_ingot', 'minecraft:gold_ingot',
      'minecraft:gold_ingot', 'minecraft:apple', 'minecraft:gold_ingot',
      'minecraft:gold_ingot', 'minecraft:gold_ingot', 'minecraft:gold_ingot'
    ],
    result: 'minecraft:golden_apple',
    count: 1,
    group: '',
    category: 'misc',
    showNotification: true,
    ...overrides
  }
}

test('有序合成生成官方风格 pattern、key 与 result', () => {
  const result = compileRecipe(base(), '1.21.11')
  expect(result.errors).toEqual([])
  expect(result.json).toEqual({
    type: 'minecraft:crafting_shaped',
    category: 'misc',
    pattern: ['AAA', 'ABA', 'AAA'],
    key: { A: 'minecraft:gold_ingot', B: 'minecraft:apple' },
    result: { id: 'minecraft:golden_apple', count: 1 }
  })
  expect(validateRecipeAgainstSchema(result.json, '1.21.11').valid).toBe(true)
})

test('1.13–1.20.4 使用旧 result.item、recipes 目录，并省略后期字段', () => {
  const universal = base({
    slots: ['minecraft:gold_ingot', '', '', '', 'minecraft:apple', '', '', '', ''],
    result: 'minecraft:golden_apple',
    count: 1
  })
  const result = compileRecipe(universal, '1.13.2')
  expect(result.json).toMatchObject({
    result: { item: 'minecraft:golden_apple', count: 1 }
  })
  expect(result.json?.category).toBeUndefined()
  expect(result.json?.show_notification).toBeUndefined()
  expect(validateRecipeAgainstSchema(result.json, '1.13.2').valid).toBe(true)
})

test('1.21.1 的 shaped key 使用 {item} 对象', () => {
  const result = compileRecipe(base(), '1.21.1')
  expect(result.json).toMatchObject({
    key: { A: { item: 'minecraft:gold_ingot' }, B: { item: 'minecraft:apple' } }
  })
  expect(validateRecipeAgainstSchema(result.json, '1.21.1').valid).toBe(true)
})

test('有序合成自动裁剪外侧空行和空列并保留中间空位', () => {
  const slots = Array<string>(9).fill('')
  slots[0] = 'minecraft:diamond'
  slots[2] = 'minecraft:diamond'
  const result = compileRecipe(base({ slots, result: 'minecraft:diamond_block', count: 1 }), '1.21.11')
  expect(result.json).toMatchObject({ pattern: ['A A'], key: { A: 'minecraft:diamond' } })
})

test('无序合成保留重复材料和顺序', () => {
  const result = compileRecipe(base({ kind: 'shapeless', slots: ['minecraft:stick', 'minecraft:stick', '', '', '', '', '', '', ''], result: 'minecraft:torch', count: 4 }), '1.21.11')
  expect(result.json).toEqual({
    type: 'minecraft:crafting_shapeless',
    category: 'misc',
    ingredients: ['minecraft:stick', 'minecraft:stick'],
    result: { id: 'minecraft:torch', count: 4 }
  })
})

test('1.21.1 的 shapeless ingredients 使用对象', () => {
  const result = compileRecipe(base({ kind: 'shapeless', slots: ['minecraft:stick', '', '', '', '', '', '', '', ''], result: 'minecraft:torch', count: 1 }), '1.21.1')
  expect(result.json).toMatchObject({ ingredients: [{ item: 'minecraft:stick' }] })
})

test('group 与 show_notification:false 只在需要时输出', () => {
  const result = compileRecipe(base({ group: 'golden_food', showNotification: false }), '1.21.11')
  expect(result.json).toMatchObject({ group: 'golden_food', show_notification: false })
})

test('自定义命名空间物品允许导出但给出明确提醒', () => {
  const result = compileRecipe(base({ slots: ['mymod:ruby', '', '', '', '', '', '', '', ''], result: 'mymod:ruby', count: 1, kind: 'shapeless' }), '1.21.11')
  expect(result.errors).toEqual([])
  expect(result.warnings).toHaveLength(2)
  expect(result.warnings.map((issue) => issue.message).join(' ')).toContain('自定义/模组物品')
  expect(result.json).toMatchObject({ ingredients: ['mymod:ruby'], result: { id: 'mymod:ruby', count: 1 } })
  expect(validateRecipeAgainstSchema(result.json, '1.21.11').valid).toBe(true)
})

test.each([
  [{ namespace: 'BadName' }, /命名空间/],
  [{ name: '../evil' }, /配方名/],
  [{ result: 'minecraft:stonez' }, /原版物品/],
  [{ result: 'minecraft:air' }, /空气/],
  [{ count: 999 }, /数量/],
  [{ slots: Array(9).fill('') }, /至少|放入/],
  [{ slots: ['mymod:ruby', '', '', '', '', '', '', '', ''], result: 'minecraft:air' }, /空气/]
])('非法配方不生成 JSON 并返回中文错误 %#', (patch, pattern) => {
  const result = compileRecipe(base(patch as Partial<RecipeDraft>), '1.21.11')
  expect(result.json).toBeNull()
  expect(result.errors.length).toBeGreaterThan(0)
  expect(result.errors.map((issue) => issue.message).join(' ')).toMatch(pattern)
})

test('未知版本给出中文错误', () => {
  const result = compileRecipe(base(), '1.99.0')
  expect(result.json).toBeNull()
  expect(result.errors.some((issue) => issue.message.includes('不支持的游戏版本'))).toBe(true)
})

test('通用样例配方在全部 53 个 Java 1.13–26.4.1 正式版上都通过 Schema', () => {
  const universal = base({
    slots: [
      'minecraft:gold_ingot', 'minecraft:gold_ingot', 'minecraft:gold_ingot',
      'minecraft:gold_ingot', 'minecraft:apple', 'minecraft:gold_ingot',
      'minecraft:gold_ingot', 'minecraft:gold_ingot', 'minecraft:gold_ingot'
    ],
    result: 'minecraft:golden_apple',
    count: 1
  })
  for (const profile of VERSIONS) {
    const compiled = compileRecipe(universal, profile.id)
    expect(compiled.json, `${profile.id} universal`).not.toBeNull()
    const schema = validateRecipeAgainstSchema(compiled.json, profile.id)
    expect(schema, `${profile.id}: ${schema.errors.join('；')}`).toMatchObject({ valid: true })
  }
})

test('解析 1.13 的旧 result.item 配方', () => {
  const parsed = parseRecipeJson('minecraft', 'golden_apple', {
    type: 'minecraft:crafting_shaped',
    pattern: ['###', '#X#', '###'],
    key: { '#': { item: 'minecraft:gold_ingot' }, X: { item: 'minecraft:apple' } },
    result: { item: 'minecraft:golden_apple', count: 1 }
  }, '1.13.2')
  expect(parsed.ok).toBe(true)
  if (parsed.ok) {
    expect(parsed.recipe.result).toBe('minecraft:golden_apple')
    expect(parsed.recipe.sourcePath).toBe('data/minecraft/recipes/golden_apple.json')
  }
})

test('解析官方风格的 modern shaped 与 legacy 对象材料', () => {
  const modern = parseRecipeJson('minecraft', 'golden_apple', {
    type: 'minecraft:crafting_shaped',
    category: 'misc',
    pattern: ['###', '#X#', '###'],
    key: { '#': 'minecraft:gold_ingot', X: 'minecraft:apple' },
    result: { count: 1, id: 'minecraft:golden_apple' }
  }, '1.21.11')
  expect(modern.ok).toBe(true)
  if (modern.ok) {
    expect(modern.recipe.kind).toBe('shaped')
    expect(modern.recipe.slots[4]).toBe('minecraft:apple')
    expect(modern.recipe.result).toBe('minecraft:golden_apple')
  }

  const legacy = parseRecipeJson('minecraft', 'torch', {
    type: 'minecraft:crafting_shapeless',
    ingredients: [{ item: 'minecraft:stick' }],
    result: { count: 4, id: 'minecraft:torch' }
  }, '1.21.1')
  expect(legacy.ok).toBe(true)
  if (legacy.ok) expect(legacy.recipe.slots[0]).toBe('minecraft:stick')
})

test('解析器将标签或替代材料标记为不可编辑而不是错误改写', () => {
  const tagged = parseRecipeJson('minecraft', 'planks', {
    type: 'minecraft:crafting_shapeless',
    ingredients: ['#minecraft:planks'],
    result: { id: 'minecraft:oak_planks', count: 1 }
  }, '1.21.11')
  expect(tagged).toMatchObject({ ok: false })
  if (!tagged.ok) expect(tagged.reason).toContain('标签')

  const alternatives = parseRecipeJson('minecraft', 'torch', {
    type: 'minecraft:crafting_shapeless',
    ingredients: [[{ item: 'minecraft:coal' }, { item: 'minecraft:charcoal' }]],
    result: { id: 'minecraft:torch', count: 1 }
  }, '1.21.11')
  expect(alternatives).toMatchObject({ ok: false })
})

test('解析器拒绝未知配方类型并保留原因', () => {
  const result: ParseRecipeResult = parseRecipeJson('minecraft', 'smelt', {
    type: 'minecraft:smelting',
    ingredient: 'minecraft:raw_iron',
    result: { id: 'minecraft:iron_ingot', count: 1 }
  }, '1.21.11')
  expect(result.ok).toBe(false)
  if (!result.ok) expect(result.reason).toContain('暂不支持')
})
