import { describe, expect, it } from 'vitest'
import type { LabTemplate } from '../src/shared/domain/lab/types'
import { worldTemplates } from '../src/shared/domain/lab/world'
import { requireVersion, VERSIONS } from '../src/shared/minecraft/versions'

const profile = requireVersion('1.21.11')
const jigsaw = worldTemplates.find(template => template.kind === 'jigsaw')!
const dimension = worldTemplates.find(template => template.kind === 'dimension')!

function build(template: LabTemplate, changes: Record<string, string> = {}) {
  const defaults = Object.fromEntries(template.fields.map(field => [field.key, field.initial]))
  return template.build({
    id: 'test', kind: template.kind, namespace: 'demo', name: 'outposts/west', values: { ...defaults, ...changes }
  }, profile)
}

describe('世界生成模板', () => {
  it('只开放声明的 Java 版本，所有资源字段都能跟随命名空间更名', () => {
    for (const template of worldTemplates) {
      expect(template.kind).toMatch(/^[a-z0-9_]+$/)
      expect(template.versions).toContain(profile.id)
      expect(VERSIONS.filter(template.supports)).toEqual([profile])
      for (const field of template.fields.filter(item => item.initial.includes(':'))) {
        expect(field.reference).toBe(true)
      }
    }
  })

  it('默认小屋仅引用原版资源，模板池、结构、结构集通过同一个嵌套资源名连接', () => {
    const files = build(jigsaw)
    expect(files.map(file => file.directory)).toEqual(['worldgen/template_pool', 'worldgen/structure', 'worldgen/structure_set'])
    expect(files[0].json).toEqual({
      fallback: 'minecraft:empty',
      elements: [{
        weight: 1,
        element: {
          element_type: 'minecraft:single_pool_element', location: 'minecraft:village/plains/houses/plains_small_house_1',
          processors: 'minecraft:empty', projection: 'rigid'
        }
      }]
    })
    expect(files[1].json).toMatchObject({
      type: 'minecraft:jigsaw', start_pool: 'demo:outposts/west', biomes: ['minecraft:plains'], size: 0,
      step: 'surface_structures', start_height: { absolute: 0 }, project_start_to_heightmap: 'WORLD_SURFACE_WG'
    })
    expect(files[2].json).toMatchObject({
      structures: [{ structure: 'demo:outposts/west', weight: 1 }],
      placement: { type: 'minecraft:random_spread', spacing: 32, separation: 8, salt: expect.any(Number) }
    })
  })

  it('自备建筑与群系标签独立于内部 ID，数值边界输出为整数', () => {
    const [pool, structure, set] = build(jigsaw, {
      location: 'other:camp/hut', biomes: '#demo:dry', size: '7', spacing: '4096', separation: '4095', salt: '2147483647'
    })
    expect(pool.json).toMatchObject({ elements: [{ element: { location: 'other:camp/hut' } }] })
    expect(structure.json).toMatchObject({ start_pool: 'demo:outposts/west', biomes: '#demo:dry', size: 7 })
    expect(set.json.placement).toMatchObject({ spacing: 4096, separation: 4095, salt: 2147483647 })
    expect(build(jigsaw, { spacing: '1', separation: '0', salt: '0' })[2].json.placement)
      .toMatchObject({ spacing: 1, separation: 0, salt: 0 })
  })

  it.each([
    ['location', 'missing_namespace'], ['location', 'demo:house.nbt'], ['location', '#demo:house'],
    ['biomes', '#demo:../forest'], ['size', '-1'], ['size', '8'], ['size', '1.5'],
    ['spacing', '0'], ['spacing', '4097'], ['separation', '-1'], ['salt', '-1'], ['salt', '2147483648']
  ])('拒绝非法结构参数 %s=%s', (key, value) => {
    expect(() => build(jigsaw, { [key]: value })).toThrow()
  })

  it.each(['8', '9'])('间隔 %s 不得等于或大于间距', separation => {
    expect(() => build(jigsaw, { spacing: '8', separation })).toThrow('平均间距必须大于最小间隔')
  })

  it('单群系维度输出独立的原版噪声生成器，不接受群系标签', () => {
    expect(build(dimension)).toEqual([{
      directory: 'dimension',
      json: {
        type: 'minecraft:overworld',
        generator: {
          type: 'minecraft:noise', settings: 'minecraft:overworld',
          biome_source: { type: 'minecraft:fixed', biome: 'minecraft:cherry_grove' }
        }
      }
    }])
    expect(build(dimension, { biome: 'demo:mountains', settings: 'minecraft:amplified' })[0].json.generator)
      .toMatchObject({ settings: 'minecraft:amplified', biome_source: { biome: 'demo:mountains' } })
    expect(() => build(dimension, { biome: '#demo:mountains' })).toThrow('生物群系 ID')
  })
})
