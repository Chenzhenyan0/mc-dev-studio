import { requireVersion, type VersionProfile } from '../../minecraft/versions'
import { numeric, resource } from './fields'
import type { LabDraft, LabField, LabTemplate } from './types'

// 1.13 和 1.14 的数据包格式号相同，不能仅按 pack.major 开放工作站。
function supportedSince(first: string) {
  const last = '26.4.1'
  const min = requireVersion(first).dataVersion
  const max = requireVersion(last).dataVersion
  return {
    versions: `${first}–${last}`,
    supports: (version: VersionProfile) => version.dataVersion >= min && version.dataVersion <= max
  }
}

function input(key: string, label: string, initial: string): LabField {
  return { key, label, initial, reference: true, hint: '物品 ID 或 #命名空间:物品标签' }
}

function output(initial: string): LabField {
  return { key: 'result', label: '产物', initial, reference: true, hint: '填写单个物品 ID，不可使用标签' }
}

function item(value: string, label: string, allowTag = false) {
  if (value === 'minecraft:air') throw new Error(`${label}不能是空气。`)
  return resource(value, label, allowTag)
}

function ingredient(value: string, version: VersionProfile, label = '原料') {
  const id = item(value, label, true)
  if (version.ingredientStyle === 'string-v1') return id
  return id.startsWith('#') ? { tag: id.slice(1) } : { item: id }
}

const dependencies = '自定义物品或标签须在目标版本中存在，本模板不会注册它们。避免与已有配方使用相同的输入组合。'

type CookingKind = 'smelting' | 'blasting' | 'smoking' | 'campfire_cooking'

function cooking(kind: CookingKind, station: string, summary: string, from: string, to: string, ticks: number): LabTemplate {
  const campfire = kind === 'campfire_cooking'
  const fields = [
    input('ingredient', '原料', from), output(to),
    { key: 'cookingtime', label: '加工时间（刻）', initial: String(ticks), hint: '1–32767 的整数，正常速度下 20 刻为 1 秒' }
  ]
  if (!campfire) fields.push({ key: 'experience', label: '单件经验', initial: '0.1', hint: '0–1000，可填小数' })
  return {
    kind, group: '配方', title: `${station}配方`, summary,
    ...supportedSince(kind === 'smelting' ? '1.13' : '1.14'),
    fields,
    guide: [
      '每份原料产出一件物品。加工时间是实际所需刻数，不会再按工作站自动折算。',
      campfire
        ? '加载数据包后执行 /reload，手持原料对点燃的营火使用，等待产物弹出。营火不发放经验。'
        : `加载数据包后执行 /reload，将原料和燃料放入${station}，等待加工完成并手动取出产物。`,
      dependencies
    ],
    build({ values }, version) {
      const id = item(values.result, '产物')
      return [{
        directory: version.recipeDir,
        json: {
          type: `minecraft:${kind}`,
          ingredient: ingredient(values.ingredient, version),
          // 旧版是字符串；1.20.5 起用单件物品对象，直到 26.1 才支持堆叠结果。
          result: version.resultStyle === 'item-v1' ? id : { id },
          cookingtime: numeric(values.cookingtime, '加工时间', 1, 32767),
          experience: campfire ? 0 : numeric(values.experience, '单件经验', 0, 1000, false)
        }
      }]
    }
  }
}

const stonecutting: LabTemplate = {
  kind: 'stonecutting', group: '配方', title: '切石机配方', summary: '将圆石切成石头台阶，可调整每次产出数量。',
  ...supportedSince('1.14'),
  fields: [
    input('ingredient', '原料', 'minecraft:cobblestone'), output('minecraft:stone_slab'),
    { key: 'count', label: '产物数量', initial: '2', hint: '1–64 的整数，不要超过物品堆叠上限' }
  ],
  guide: [
    '加载数据包后执行 /reload，在切石机中放入一个原料，选择产物并核对数量。',
    dependencies
  ],
  build({ values }, version) {
    const id = item(values.result, '产物')
    const count = numeric(values.count, '产物数量', 1, 64)
    return [{
      directory: version.recipeDir,
      json: {
        type: 'minecraft:stonecutting',
        ingredient: ingredient(values.ingredient, version),
        // 1.20.5 前 count 与字符串 result 同级，之后移入结果堆叠。
        ...(version.resultStyle === 'item-v1' ? { result: id, count } : { result: { id, count } })
      }
    }]
  }
}

function smithingInputs(values: LabDraft['values'], version: VersionProfile) {
  return {
    template: ingredient(values.template, version, '锻造模板'),
    base: ingredient(values.base, version, '基底'),
    addition: ingredient(values.addition, version, '附加材料')
  }
}

const transform: LabTemplate = {
  kind: 'smithing_transform', group: '配方', title: '锻造台升级', summary: '用下界合金升级模板和钻石，把铁镐升级为钻石镐。',
  ...supportedSince('1.20'),
  fields: [
    input('template', '锻造模板', 'minecraft:netherite_upgrade_smithing_template'),
    input('base', '基底', 'minecraft:iron_pickaxe'),
    input('addition', '附加材料', 'minecraft:diamond'),
    output('minecraft:diamond_pickaxe')
  ],
  guide: [
    '仅生成三槽升级配方，不生成旧版双槽锻造。产物固定为一件，建议使用同类装备。',
    '加载数据包后执行 /reload，在锻造台从左至右放入模板、基底、附加材料，核对结果栏。',
    dependencies
  ],
  build({ values }, version) {
    const id = item(values.result, '产物')
    return [{
      directory: version.recipeDir,
      json: {
        type: 'minecraft:smithing_transform',
        ...smithingInputs(values, version),
        result: version.resultStyle === 'item-v1' ? { item: id } : { id, count: 1 }
      }
    }]
  }
}

const trim: LabTemplate = {
  kind: 'smithing_trim', group: '配方', title: '锻造台纹饰', summary: '用纸作模板，为盔甲添加哨兵纹饰。',
  // 旧版根据模板物品推导纹饰，不能直接指定 pattern。
  ...supportedSince('1.21.5'),
  fields: [
    input('template', '锻造模板', 'minecraft:paper'),
    input('base', '基底', '#minecraft:trimmable_armor'),
    input('addition', '附加材料', '#minecraft:trim_materials'),
    { key: 'pattern', label: '纹饰图案', initial: 'minecraft:sentry', reference: true, hint: '已注册的纹饰图案 ID，不是模板物品 ID' }
  ],
  guide: [
    '仅支持可指定图案的版本。产物是添加纹饰后的基底；自定义图案需另行提供纹饰定义及对应纹理。',
    '加载数据包后执行 /reload，按模板、盔甲、纹饰材料的顺序放入锻造台。默认可用纸、铁胸甲和红石粉测试。',
    dependencies
  ],
  build({ values }, version) {
    return [{
      directory: version.recipeDir,
      json: {
        type: 'minecraft:smithing_trim',
        ...smithingInputs(values, version),
        pattern: resource(values.pattern, '纹饰图案')
      }
    }]
  }
}

export const processingTemplates: LabTemplate[] = [
  cooking('smelting', '熔炉', '将沙砾烧成玻璃，设置耗时与经验。', 'minecraft:gravel', 'minecraft:glass', 200),
  cooking('blasting', '高炉', '熔炼铁栏杆，回收铁粒。', 'minecraft:iron_bars', 'minecraft:iron_nugget', 100),
  cooking('smoking', '烟熏炉', '将小麦烘烤成面包。', 'minecraft:wheat', 'minecraft:bread', 100),
  cooking('campfire_cooking', '营火', '在点燃的营火上把可可豆烤成曲奇。', 'minecraft:cocoa_beans', 'minecraft:cookie', 600),
  stonecutting, transform, trim
]
