import { describe, expect, it } from 'vitest'
import { modernTemplates } from '../src/shared/domain/lab/modern'
import { DEFAULT_VERSION, requireVersion, VERSIONS } from '../src/shared/minecraft/versions'

function template(kind: string) {
  const item = modernTemplates.find(t => t.kind === kind)
  if (!item) throw new Error(`缺少模板：${kind}`)
  return item
}

function build(kind: string, version: string, patch: Record<string, string> = {}) {
  const item = template(kind)
  const profile = requireVersion(version)
  const defaults = Object.fromEntries(item.fields.map(field => [field.key, field.initial]))
  return item.build({ id: 'draft', kind, namespace: 'demo', name: 'tools/wind', values: { ...defaults, ...patch } }, profile)
}

describe('装备、交易与环境的可用范围', () => {
  it('版本下限、上限与标注一致；默认版不开放新版交易', () => {
    const first: Record<string, string> = {
      enchantment: '1.21', equippable: '1.21.2',
      villager_trade: '26.1', villager_trade_tag: '26.1', trade_set: '26.1',
      timeline: '1.21.11', timeline_tag: '1.21.11'
    }
    expect(modernTemplates.map(t => t.kind).sort()).toEqual(Object.keys(first).sort())
    for (const item of modernTemplates) {
      expect(item.versions).toBe(`${first[item.kind]}–26.4.1`)
      const start = VERSIONS.findIndex(v => v.id === first[item.kind])
      const end = VERSIONS.findIndex(v => v.id === '26.4.1')
      expect(VERSIONS.filter(item.supports)).toEqual(VERSIONS.slice(start, end + 1))
      expect(item.supports({ ...VERSIONS[end], dataVersion: VERSIONS[end].dataVersion + 1 })).toBe(false)
    }
    expect(modernTemplates.filter(t => t.supports(requireVersion(DEFAULT_VERSION))).map(t => t.kind).sort())
      .toEqual(['enchantment', 'equippable', 'timeline', 'timeline_tag'])
  })

  it('所有可用版本的初始表单均生成有效目录和非空 JSON，引用字段可随命名空间变更', () => {
    for (const item of modernTemplates) {
      expect(item.kind).toMatch(/^[a-z0-9_]+$/)
      expect(item.fields.filter(f => f.initial.includes(':')).every(f => f.reference)).toBe(true)
      for (const field of item.fields) {
        if (field.options) expect(field.options.map(o => o.value)).toContain(field.initial)
      }
      for (const version of VERSIONS.filter(item.supports)) {
        const files = build(item.kind, version.id)
        expect(files).toHaveLength(1)
        expect(files[0].directory).toMatch(/^(tags\/)?[a-z_]+$/)
        expect(Object.keys(files[0].json).length).toBeGreaterThan(0)
        expect(JSON.parse(JSON.stringify(files))).toEqual(files)
      }
    }
  })
})

describe('附魔和可穿戴组件', () => {
  it('主手伤害按等级线性增加，文字与物品标签分别序列化', () => {
    expect(build('enchantment', '1.21', {
      description: '试炼', items: '#demo:tools/blades', maxLevel: '4', weight: '10', base: '2.25', increase: '0.5'
    })).toEqual([{ directory: 'enchantment', json: {
      description: { text: '试炼' }, supported_items: '#demo:tools/blades', primary_items: '#demo:tools/blades',
      max_level: 4, weight: 10, min_cost: { base: 4, per_level_above_first: 8 },
      max_cost: { base: 24, per_level_above_first: 8 }, anvil_cost: 2, slots: ['mainhand'],
      effects: { 'minecraft:damage': [{ effect: {
        type: 'minecraft:add', value: { type: 'minecraft:linear', base: 2.25, per_level_above_first: 0.5 }
      } }] }
    } }])
  })

  it('物品修饰器从 26.3 起仅使用 type，不混写 function', () => {
    for (const version of ['1.21.2', '1.21.11', '26.2', '26.3', '26.4.1']) {
      const key = ['26.3', '26.4.1'].includes(version) ? 'type' : 'function'
      expect(build('equippable', version, { slot: 'feet', wearer: '#demo:wearers', swappable: 'false' }))
        .toEqual([{ directory: 'item_modifier', json: {
          [key]: 'minecraft:set_components', components: {
            'minecraft:equippable': { slot: 'feet', allowed_entities: '#demo:wearers', swappable: false }
          }
        } }])
    }
  })
})

describe('村民交易与候选池', () => {
  it('交换双方、数量、上限和商人经验使用常量，单项交易可直接由交易集引用', () => {
    expect(build('villager_trade', '26.1', {
      wants: 'minecraft:wheat', price: '16', gives: 'minecraft:emerald', count: '2', maxUses: '12', xp: '0'
    })).toEqual([{ directory: 'villager_trade', json: {
      wants: { id: 'minecraft:wheat', count: 16 }, gives: { id: 'minecraft:emerald', count: 2 }, max_uses: 12, xp: 0
    } }])
    expect(build('trade_set', '26.1', { trades: 'demo:farmer/grain' }))
      .toEqual([{ directory: 'trade_set', json: { trades: 'demo:farmer/grain', amount: 1 } }])
  })

  it('以保留原标签的方式追加候选交易，可从标签抽选多项', () => {
    expect(build('villager_trade_tag', '26.4.1', { trade: 'demo:farmer/grain' }))
      .toEqual([{ directory: 'tags/villager_trade', json: { replace: false, values: ['demo:farmer/grain'] } }])
    expect(build('trade_set', '26.4.1', { trades: '#demo:farmer/fresh', amount: '3' }))
      .toEqual([{ directory: 'trade_set', json: { trades: '#demo:farmer/fresh', amount: 3 } }])
    expect(() => build('trade_set', '26.4.1', { trades: 'demo:farmer/grain', amount: '2' })).toThrow('抽选数量')
  })
})

describe('环境属性时间线', () => {
  it('1.21.11 不写时钟，26.1 起同一轨道写主世界时钟；时间线标签单独追加', () => {
    const values = { period: '600', secondTick: '299', startColor: '#aabbcc', secondColor: '#0011FF' }
    const body = {
      period_ticks: 600, tracks: { 'minecraft:visual/sky_color': {
        keyframes: [{ ticks: 0, value: '#aabbcc' }, { ticks: 299, value: '#0011FF' }]
      } }
    }
    expect(build('timeline', '1.21.11', values)).toEqual([{ directory: 'timeline', json: body }])
    expect(build('timeline', '26.1', values)).toEqual([{ directory: 'timeline', json: { ...body, clock: 'minecraft:overworld' } }])
    expect(build('timeline', '26.4.1', { ...values, attribute: 'fog' })[0].json.tracks)
      .toEqual({ 'minecraft:visual/fog_color': body.tracks['minecraft:visual/sky_color'] })
    expect(build('timeline_tag', '1.21.11', { timeline: 'demo:morning' }))
      .toEqual([{ directory: 'tags/timeline', json: { replace: false, values: ['demo:morning'] } }])
  })
})

it.each([
  ['enchantment', 'items', '#bad'], ['enchantment', 'maxLevel', '256'], ['enchantment', 'weight', '0'],
  ['enchantment', 'base', '1e3'], ['equippable', 'wearer', 'bad:../path'],
  ['villager_trade', 'wants', '#demo:items'], ['villager_trade', 'gives', 'minecraft:air'],
  ['villager_trade', 'price', '0'], ['villager_trade', 'count', '65'], ['villager_trade', 'xp', '-1'],
  ['villager_trade', 'maxUses', '1.5'], ['villager_trade_tag', 'trade', '#demo:other'],
  ['trade_set', 'trades', 'demo:Bad'], ['trade_set', 'amount', '0'],
  ['timeline', 'startColor', '00ff00'], ['timeline', 'secondColor', '#aaffff00'],
  ['timeline', 'period', '1'], ['timeline', 'secondTick', '24000'], ['timeline_tag', 'timeline', 'day']
])('%s 拒绝无效字段 %s=%s', (kind, key, value) => {
  expect(() => build(kind, '26.4.1', { [key]: value })).toThrow()
})
