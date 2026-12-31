import { numeric, resource } from './fields'
import type { LabTemplate } from './types'

const world: Pick<LabTemplate, 'group' | 'versions' | 'supports'> = {
  group: '世界生成',
  versions: 'Java 1.21.11',
  supports: version => version.id === '1.21.11'
}

export const worldTemplates: LabTemplate[] = [
  {
    ...world,
    kind: 'jigsaw',
    title: '自定义拼图结构',
    summary: '生成相互引用的模板池、结构和结构集。默认在平原放置原版小屋，可换成自己的 NBT。',
    fields: [
      { key: 'location', label: '结构模板 ID', initial: 'minecraft:village/plains/houses/plains_small_house_1', reference: true, hint: '指向游戏中的建筑或自备结构，不带 .nbt。' },
      { key: 'biomes', label: '生物群系或标签', initial: 'minecraft:plains', reference: true, hint: '例如 minecraft:plains 或 #minecraft:is_overworld。' },
      { key: 'size', label: '拼图扩展深度', initial: '0', hint: '本模板限 0–7；0 只放置起始建筑。' },
      { key: 'spacing', label: '平均间距（区块）', initial: '32', hint: '1–4096，必须大于最小间隔。' },
      { key: 'separation', label: '最小间隔（区块）', initial: '8', hint: '0–4095，数值越大，候选位置越规则。' },
      { key: 'salt', label: '分布盐值', initial: '16438172', hint: '0–2147483647；不同结构集宜使用不同盐值，避免候选区块重合。' }
    ],
    guide: [
      '资源名决定模板池、结构和结构集的共同 ID；结构模板 ID 另指建筑本身。默认小屋由游戏提供，导出包不含 NBT。',
      '自建示例：用同版游戏的结构方块保存 demo:camp/hut，在存档的 generated 目录找到 hut.nbt，复制到导出包的 data/demo/structure/camp/hut.nbt，结构模板 ID 填 demo:camp/hut。每次重新导出后都要确认文件在包内。',
      '深度大于 0 时，建筑内需有拼图方块，并由游戏或数据包提供其指向的额外模板池和建筑。工具不检查这些外部资源是否存在。',
      '在创建测试世界时启用数据包和生成结构，开启作弊。用 /place template <结构模板ID> 检查建筑，再用 /locate structure <命名空间>:<资源名> 查找自然生成位置。改动世界生成后请新建测试世界，不能只用 /reload。'
    ],
    build({ namespace, name, values }) {
      // 三个注册表共用资源 ID，但模板池内的 location 属于独立的 NBT 资源。
      const id = resource(`${namespace}:${name}`, '结构 ID')
      const location = resource(values.location, '结构模板 ID')
      if (location.endsWith('.nbt')) throw new Error('结构模板 ID 不要带 .nbt 后缀。')
      const biomes = resource(values.biomes, '生物群系或标签', true)
      const size = numeric(values.size, '拼图扩展深度', 0, 7)
      const spacing = numeric(values.spacing, '平均间距', 1, 4096)
      const separation = numeric(values.separation, '最小间隔', 0, 4095)
      if (spacing <= separation) throw new Error('平均间距必须大于最小间隔。')
      const salt = numeric(values.salt, '分布盐值', 0, 2147483647)
      return [
        {
          directory: 'worldgen/template_pool',
          json: {
            fallback: 'minecraft:empty',
            elements: [{
              weight: 1,
              element: { element_type: 'minecraft:single_pool_element', location, processors: 'minecraft:empty', projection: 'rigid' }
            }]
          }
        },
        {
          directory: 'worldgen/structure',
          json: {
            type: 'minecraft:jigsaw', biomes: biomes.startsWith('#') ? biomes : [biomes],
            step: 'surface_structures', spawn_overrides: {}, terrain_adaptation: 'beard_thin',
            start_pool: id, size, start_height: { absolute: 0 }, project_start_to_heightmap: 'WORLD_SURFACE_WG',
            max_distance_from_center: 80, use_expansion_hack: false
          }
        },
        {
          directory: 'worldgen/structure_set',
          json: {
            structures: [{ structure: id, weight: 1 }],
            placement: { type: 'minecraft:random_spread', spacing, separation, salt }
          }
        }
      ]
    }
  },
  {
    ...world,
    kind: 'dimension',
    title: '单群系维度',
    summary: '在独立维度里使用主世界规则、噪声地形和一个固定生物群系，默认是樱花树林。',
    fields: [
      { key: 'biome', label: '生物群系 ID', initial: 'minecraft:cherry_grove', reference: true, hint: '填单个已注册群系，如 minecraft:desert，不支持标签。' },
      {
        key: 'settings', label: '噪声地形', initial: 'minecraft:overworld', reference: true,
        options: [
          { value: 'minecraft:overworld', label: '主世界' },
          { value: 'minecraft:amplified', label: '放大化' }
        ]
      }
    ],
    guide: [
      '使用自己的命名空间，避免覆盖原版维度。只生成维度定义，不生成传送门；自定义群系需要另行提供。',
      '新建测试世界时启用数据包并允许作弊。先切换到旁观模式，再用 /execute in <命名空间>:<资源名> run tp @s 0 200 0 进入，按 F3 核对维度与群系。',
      '在旁观模式下用 /execute in minecraft:overworld run tp @s 0 200 0 返回主世界，找到安全地面再切换模式。不要依靠 /reload 添加维度。'
    ],
    build({ values }) {
      return [{
        directory: 'dimension',
        json: {
          type: 'minecraft:overworld',
          generator: {
            type: 'minecraft:noise', settings: resource(values.settings, '噪声地形'),
            biome_source: { type: 'minecraft:fixed', biome: resource(values.biome, '生物群系 ID') }
          }
        }
      }]
    }
  }
]
