import { describe, expect, it } from 'vitest'
import { processingTemplates } from '../src/shared/domain/lab/processing'
import { getItemInfo } from '../src/shared/minecraft/items'
import { DEFAULT_VERSION, requireVersion, VERSIONS } from '../src/shared/minecraft/versions'

function template(kind: string) {
  const found = processingTemplates.find(t => t.kind === kind)
  if (!found) throw new Error(`缺少模板：${kind}`)
  return found
}

function build(kind: string, version: string, changes: Record<string, string> = {}) {
  const t = template(kind)
  const values = Object.fromEntries(t.fields.map(field => [field.key, field.initial]))
  const draft = { id: 'test', namespace: 'test', name: 'process', kind, values: { ...values, ...changes } }
  return t.build(draft, requireVersion(version))[0]
}

describe('加工配方模板', () => {
  it('逐版检查可用范围、默认物品与资源引用标记', () => {
    const starts: Record<string, string> = {
      smelting: '1.13', blasting: '1.14', smoking: '1.14', campfire_cooking: '1.14',
      stonecutting: '1.14', smithing_transform: '1.20', smithing_trim: '1.21.5'
    }
    expect(processingTemplates.map(t => t.kind).sort()).toEqual(Object.keys(starts).sort())
    for (const t of processingTemplates) {
      expect(t.supports(requireVersion(DEFAULT_VERSION))).toBe(true)
      for (const v of VERSIONS) {
        const supported = v.releasedAt >= requireVersion(starts[t.kind]).releasedAt && v.releasedAt <= requireVersion('26.4.1').releasedAt
        expect(t.supports(v), `${t.kind} @ ${v.id}`).toBe(supported)
        if (!supported) continue
        for (const field of t.fields) {
          const { initial, key } = field
          expect(Boolean(field.reference)).toBe(initial.includes(':'))
          if (initial.startsWith('minecraft:') && key !== 'pattern') {
            expect(getItemInfo(initial, v.id).exists, `${initial} @ ${v.id}`).toBe(true)
          }
        }
        const file = build(t.kind, v.id)
        expect(file.directory).toBe(v.recipeDir)
        expect(file.json.type).toBe(`minecraft:${t.kind}`)
      }
    }
  })

  it.each(['smelting', 'smoking', 'blasting', 'campfire_cooking'])('%s 使用单件结果而非工作台堆叠结果', kind => {
    const values = { ingredient: '#test:foods/raw', result: 'test:toast', cookingtime: '70', experience: '0.25' }
    const common = { type: `minecraft:${kind}`, cookingtime: 70, experience: kind === 'campfire_cooking' ? 0 : 0.25 }
    expect(build(kind, '1.20.4', values)).toEqual({
      directory: 'recipes', json: { ...common, ingredient: { tag: 'test:foods/raw' }, result: 'test:toast' }
    })
    expect(build(kind, '1.20.5', values)).toEqual({
      directory: 'recipes', json: { ...common, ingredient: { tag: 'test:foods/raw' }, result: { id: 'test:toast' } }
    })
    expect(build(kind, '1.21', values)).toEqual({
      directory: 'recipe', json: { ...common, ingredient: { tag: 'test:foods/raw' }, result: { id: 'test:toast' } }
    })
    expect(build(kind, '1.21.2', values)).toEqual({
      directory: 'recipe', json: { ...common, ingredient: '#test:foods/raw', result: { id: 'test:toast' } }
    })
  })

  it('切石在 1.20.5 移动数量字段，在 1.21.2 切换材料格式', () => {
    const values = { ingredient: 'minecraft:stone', result: 'minecraft:stone_slab', count: '3' }
    const type = 'minecraft:stonecutting'
    const ingredient = { item: 'minecraft:stone' }
    const result = { id: 'minecraft:stone_slab', count: 3 }
    expect(build('stonecutting', '1.14', values).json).toEqual({ type, ingredient, result: result.id, count: 3 })
    expect(build('stonecutting', '1.20.4', values).json).toEqual({ type, ingredient, result: result.id, count: 3 })
    expect(build('stonecutting', '1.20.5', values).json).toEqual({ type, ingredient, result })
    expect(build('stonecutting', '1.21.1', values).json).toEqual({ type, ingredient, result })
    expect(build('stonecutting', '1.21.2', values).json).toEqual({ type, ingredient: ingredient.item, result })
  })

  it('三槽升级独立转换每个材料，旧版产物是 item 对象而非字符串', () => {
    const raw = { template: 'test:upgrade', base: '#test:tools', addition: 'minecraft:diamond' }
    const old = { template: { item: raw.template }, base: { tag: 'test:tools' }, addition: { item: raw.addition } }
    const type = 'minecraft:smithing_transform'
    const id = 'minecraft:diamond_pickaxe'
    expect(build('smithing_transform', '1.20', raw).json).toEqual({ type, ...old, result: { item: id } })
    expect(build('smithing_transform', '1.20.5', raw).json).toEqual({ type, ...old, result: { id, count: 1 } })
    expect(build('smithing_transform', '1.21.11', raw).json).toEqual({ type, ...raw, result: { id, count: 1 } })
  })

  it('显式纹饰图案只在 1.21.5 起开放，不能附带产物', () => {
    expect(template('smithing_trim').supports(requireVersion('1.21.4'))).toBe(false)
    expect(build('smithing_trim', '1.21.5', { pattern: 'test:wave' }).json).toEqual({
      type: 'minecraft:smithing_trim', template: 'minecraft:paper', base: '#minecraft:trimmable_armor',
      addition: '#minecraft:trim_materials', pattern: 'test:wave'
    })
  })

  it.each([
    ['smelting', 'ingredient', 'sand'], ['smelting', 'ingredient', '#bad:../sand'],
    ['smelting', 'cookingtime', '0'], ['blasting', 'cookingtime', '1.5'], ['campfire_cooking', 'cookingtime', '32768'],
    ['smoking', 'experience', '-0.1'], ['blasting', 'experience', 'NaN'], ['smelting', 'experience', '1e3'],
    ['stonecutting', 'count', '0'], ['stonecutting', 'count', '64.1'], ['stonecutting', 'count', '65'],
    ['stonecutting', 'result', '#test:blocks'], ['smithing_transform', 'template', 'Bad:id'],
    ['smithing_transform', 'base', 'minecraft:air'], ['smithing_transform', 'addition', 'test:'],
    ['smithing_transform', 'result', 'minecraft:air'], ['smithing_trim', 'pattern', '#test:wave']
  ])('%s 拒绝非法 %s = %s', (kind, key, value) => {
    expect(() => build(kind, DEFAULT_VERSION, { [key]: value })).toThrow()
  })
})
