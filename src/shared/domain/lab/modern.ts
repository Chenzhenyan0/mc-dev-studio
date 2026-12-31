import { requireVersion, type VersionProfile } from '../../minecraft/versions'
import { numeric, resource } from './fields'
import type { LabTemplate } from './types'

// 只覆盖已核对的正式版；增加新版本时需复查注册表和物品修饰器格式。
const last = requireVersion('26.4.1')
function supportedFrom(first: string) {
  const min = requireVersion(first).dataVersion
  return {
    versions: `${first}–${last.id}`,
    supports: (version: VersionProfile) => version.dataVersion >= min && version.dataVersion <= last.dataVersion
  }
}

const trades = supportedFrom('26.1')
const timelines = supportedFrom('1.21.11')
const clockRequired = requireVersion('26.1').dataVersion
const modifierTypeChange = requireVersion('26.3').dataVersion

function tradeItem(value: string, label: string) {
  const id = resource(value, label)
  if (id === 'minecraft:air') throw new Error(`${label}不能是空气。`)
  return id
}

function color(value: string, label: string) {
  if (!/^#[0-9a-fA-F]{6}$/.test(value)) throw new Error(`${label}应为六位十六进制颜色，例如 #579be0。`)
  return value
}

export const modernTemplates: LabTemplate[] = [
  {
    kind: 'enchantment', group: '装备与交易', title: '主手伤害附魔',
    summary: '为指定物品添加随附魔等级增长的攻击伤害。',
    ...supportedFrom('1.21'),
    fields: [
      { key: 'description', label: '附魔名称', initial: '逐风' },
      { key: 'items', label: '适用物品或标签', initial: '#minecraft:swords', reference: true, hint: '例如 minecraft:iron_sword 或 #minecraft:swords。' },
      { key: 'maxLevel', label: '最高等级', initial: '3', hint: '1–255 的整数。' },
      { key: 'weight', label: '抽选权重', initial: '6', hint: '1–1024 的整数。' },
      { key: 'base', label: '一级额外伤害', initial: '1.5', hint: '0.01–1024，可填小数。' },
      { key: 'increase', label: '每级伤害增量', initial: '0.75', hint: '0–1024，可填小数。' }
    ],
    guide: [
      '在测试世界启用数据包，重新进入世界。主手拿适用物品，执行 /enchant @s 命名空间:资源名 1。',
      '比较附魔前后攻击同种目标的伤害。仅主手生效，不自动加入附魔台、战利品或交易的附魔标签。'
    ],
    build({ values: v }) {
      const items = resource(v.items, '适用物品', true)
      return [{ directory: 'enchantment', json: {
        description: { text: v.description },
        supported_items: items,
        primary_items: items,
        max_level: numeric(v.maxLevel, '最高等级', 1, 255),
        weight: numeric(v.weight, '抽选权重', 1, 1024),
        min_cost: { base: 4, per_level_above_first: 8 },
        max_cost: { base: 24, per_level_above_first: 8 },
        anvil_cost: 2,
        slots: ['mainhand'],
        effects: {
          'minecraft:damage': [{ effect: {
            type: 'minecraft:add',
            value: {
              type: 'minecraft:linear',
              base: numeric(v.base, '一级额外伤害', 0.01, 1024, false),
              per_level_above_first: numeric(v.increase, '每级伤害增量', 0, 1024, false)
            }
          } }]
        }
      } }]
    }
  },
  {
    kind: 'equippable', group: '装备与交易', title: '可穿戴装备',
    summary: '用物品修饰器设置装备槽位、穿戴者和右键替换规则。',
    ...supportedFrom('1.21.2'),
    fields: [
      { key: 'slot', label: '装备槽位', initial: 'head', options: [
        { value: 'head', label: '头部' }, { value: 'chest', label: '胸部' },
        { value: 'legs', label: '腿部' }, { value: 'feet', label: '脚部' }
      ] },
      { key: 'wearer', label: '可穿戴的实体或标签', initial: 'minecraft:player', reference: true, hint: '实体类型 ID 或 #命名空间:实体类型标签。' },
      { key: 'swappable', label: '右键替换装备', initial: 'true', options: [
        { value: 'true', label: '允许' }, { value: 'false', label: '禁止' }
      ] }
    ],
    guide: [
      '启用数据包后执行 /reload，主手拿一个普通物品，执行 /item modify entity @s weapon.mainhand 命名空间:资源名。',
      '将物品放入指定装备槽验证。该操作替换原有可穿戴组件，不添加护甲值或模型；未指定模型时仅头部可显示物品本身。'
    ],
    build({ values: v }, version) {
      // 26.3 起独立物品修饰器仍为单个战利品函数，但函数类型键改为 type。
      return [{ directory: 'item_modifier', json: {
        [version.dataVersion >= modifierTypeChange ? 'type' : 'function']: 'minecraft:set_components',
        components: { 'minecraft:equippable': {
          slot: v.slot,
          allowed_entities: resource(v.wearer, '可穿戴的实体', true),
          swappable: v.swappable === 'true'
        } }
      } }]
    }
  },
  {
    kind: 'villager_trade', group: '装备与交易', title: '村民交易',
    summary: '定义单项物品交换、补货前使用次数和商人经验。',
    ...trades,
    fields: [
      { key: 'wants', label: '村民收取的物品', initial: 'minecraft:emerald', reference: true },
      { key: 'price', label: '收取数量', initial: '3', hint: '1–64，不超过该物品的堆叠上限。' },
      { key: 'gives', label: '村民提供的物品', initial: 'minecraft:honeycomb', reference: true },
      { key: 'count', label: '提供数量', initial: '5', hint: '1–64，不超过该物品的堆叠上限。' },
      { key: 'maxUses', label: '补货前使用次数', initial: '8', hint: '1–1024 的整数。' },
      { key: 'xp', label: '每次商人获得经验', initial: '2', hint: '0–1024 的整数。' }
    ],
    guide: [
      '物品必须是已注册的单个物品 ID。模板只检查 ID 格式和数量范围，不查询物品的实际堆叠上限。',
      '单项交易不会自动分配给职业。用“村民交易标签”追加候选项，或在“村民交易集”中直接引用本交易。',
      '在新测试世界让村民首次获得对应职业，检查交易内容。已有村民可能保留旧交易。'
    ],
    build({ values: v }) {
      return [{ directory: 'villager_trade', json: {
        wants: { id: tradeItem(v.wants, '收取物品'), count: numeric(v.price, '收取数量', 1, 64) },
        gives: { id: tradeItem(v.gives, '提供物品'), count: numeric(v.count, '提供数量', 1, 64) },
        max_uses: numeric(v.maxUses, '补货前使用次数', 1, 1024),
        xp: numeric(v.xp, '商人经验', 0, 1024)
      } }]
    }
  },
  {
    kind: 'villager_trade_tag', group: '装备与交易', title: '村民交易标签',
    summary: '向指定交易标签追加一项候选交易，保留已有条目。',
    ...trades,
    fields: [
      { key: 'trade', label: '单项交易 ID', initial: 'minecraft:farmer/1/wheat_emerald', reference: true, hint: '填写交易的命名空间:资源名，不带 #。' }
    ],
    guide: [
      '例如向新手农民追加候选项：登记并选择 minecraft 命名空间，资源名填 farmer/level_1，交易 ID 改为你的交易。',
      '交易集会从候选项中抽选，并非每位新手农民都会提供这项交易。自定义标签需在交易集中用 # 引用。'
    ],
    build({ values: v }) {
      return [{ directory: 'tags/villager_trade', json: { replace: false, values: [resource(v.trade, '单项交易')] } }]
    }
  },
  {
    kind: 'trade_set', group: '装备与交易', title: '村民交易集',
    summary: '从交易标签抽选不重复的交易，或指定一项固定交易。',
    ...trades,
    fields: [
      { key: 'trades', label: '交易 ID 或交易标签', initial: '#minecraft:farmer/level_1', reference: true, hint: '标签以 # 开头，单项交易不带 #。' },
      { key: 'amount', label: '抽选数量', initial: '1', hint: '标签可填 1–64，单项交易填 1。' }
    ],
    guide: [
      '原版只使用指定名称的交易集。例如选择 minecraft 命名空间、资源名填 farmer/level_1 会替换新手农民的交易集，并非追加。',
      '仅在测试世界中验证：让新村民成为农民，查看抽出的交易。条目不足时只抽取可用项；只想追加候选项请用“村民交易标签”。'
    ],
    build({ values: v }) {
      const source = resource(v.trades, '交易 ID 或交易标签', true)
      const amount = numeric(v.amount, '抽选数量', 1, source.startsWith('#') ? 64 : 1)
      return [{ directory: 'trade_set', json: { trades: source, amount } }]
    }
  },
  {
    kind: 'timeline', group: '环境', title: '环境属性时间线',
    summary: '用两帧颜色控制天空或雾色，在一个周期内往返变化。',
    ...timelines,
    fields: [
      { key: 'attribute', label: '环境属性', initial: 'sky', options: [
        { value: 'sky', label: '天空颜色' }, { value: 'fog', label: '雾的颜色' }
      ] },
      { key: 'period', label: '循环周期（刻）', initial: '24000', hint: '2–2147483647 的整数，通常一天为 24000 刻。' },
      { key: 'secondTick', label: '第二帧时间（刻）', initial: '12000', hint: '大于 0 且小于循环周期。' },
      { key: 'startColor', label: '起始颜色', initial: '#69b9ed', hint: '格式：#RRGGBB。' },
      { key: 'secondColor', label: '第二帧颜色', initial: '#ed977c', hint: '格式：#RRGGBB。' }
    ],
    guide: [
      '环境属性写在时间线的轨道中。时间线必须由维度类型或其时间线标签引用，单独导出不生效。',
      '用“时间线标签”将本时间线追加到 minecraft:in_overworld。26.1 起使用主世界时钟，天空颜色仅对主世界类型的天空有效。',
      '在新测试世界的主世界晴天，分别执行 /time set 0 和 /time set 第二帧刻数，观察对应颜色。天气和其他时间线也可能影响显示。'
    ],
    build({ values: v }, version) {
      const period = numeric(v.period, '循环周期', 2, 2147483647)
      const tick = numeric(v.secondTick, '第二帧时间', 1, period - 1)
      const attribute = v.attribute === 'sky' ? 'minecraft:visual/sky_color' : 'minecraft:visual/fog_color'
      return [{ directory: 'timeline', json: {
        ...(version.dataVersion >= clockRequired ? { clock: 'minecraft:overworld' } : {}),
        period_ticks: period,
        tracks: { [attribute]: { keyframes: [
          { ticks: 0, value: color(v.startColor, '起始颜色') },
          { ticks: tick, value: color(v.secondColor, '第二帧颜色') }
        ] } }
      } }]
    }
  },
  {
    kind: 'timeline_tag', group: '环境', title: '时间线标签',
    summary: '追加一条时间线，让使用该标签的维度加载它。',
    ...timelines,
    fields: [
      { key: 'timeline', label: '时间线 ID', initial: 'minecraft:day', reference: true, hint: '填已定义的时间线 ID，不带 #。' }
    ],
    guide: [
      '例如在主世界启用自定义时间线：登记并选择 minecraft 命名空间，资源名填 in_overworld，将时间线 ID 改为你的时间线。',
      '模板保留原有标签内容。自定义标签需由维度类型引用；创建测试世界，检查对应维度中的环境变化。'
    ],
    build({ values: v }) {
      return [{ directory: 'tags/timeline', json: { replace: false, values: [resource(v.timeline, '时间线')] } }]
    }
  }
]
