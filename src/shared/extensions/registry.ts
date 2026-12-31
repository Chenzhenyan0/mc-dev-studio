export type ExtensionKind = 'data-pack' | 'resource-pack' | 'server-plugin' | 'mod' | 'assistant'

export interface StudioExtension {
  id: string
  title: string
  kind: ExtensionKind
  status: 'available' | 'planned'
  summary: string
  /** Folder boundary or module contract this extension owns. */
  boundary: string
  capabilities: string[]
  /** Only available modules expose a working entry point in the UI. */
  entry?: string
}

export const EXTENSIONS: StudioExtension[] = [
  {
    id: 'data-pack.recipes',
    title: '数据包 · 合成配方工作台',
    kind: 'data-pack',
    status: 'available',
    summary: '用可视化 3×3 表单生成有序与无序合成配方，实时校验并导出标准数据包。',
    boundary: 'src/shared/minecraft + src/shared/domain/recipe.ts',
    capabilities: ['有序合成 crafting_shaped', '无序合成 crafting_shapeless', '1.13–26.4.1 版本档案', '数据包文件夹与 ZIP 导出'],
    entry: 'recipes'
  },
  {
    id: 'resource-pack.editor',
    title: '资源包 · 物品贴图工作台',
    kind: 'resource-pack',
    status: 'planned',
    summary: '读取本机官方 Minecraft 客户端里的真实物品贴图作为底稿，替换 PNG 并导出完整资源包。',
    boundary: 'src/shared/modules/resourcepack.ts + assets/<namespace> 输出契约',
    capabilities: ['真实原版贴图读取', 'item definition / model 生成', 'pack.png 图标', '资源包文件夹与 ZIP'],
    entry: 'resourcepack'
  },
  {
    id: 'server-plugin.paper-scaffold',
    title: '服务端插件 · Paper / Spigot 工程',
    kind: 'server-plugin',
    status: 'planned',
    summary: '生成可导入 IDE 的 Paper 或 Spigot Gradle 工程、plugin.yml、JavaPlugin 主类和命令骨架。',
    boundary: 'src/shared/modules/pluginproject.ts + src/main/java/<package> 输出契约',
    capabilities: ['Paper API 依赖', 'Spigot API 依赖', 'plugin.yml 与命令', '完整 Gradle 工程'],
    entry: 'plugin'
  },
  {
    id: 'mod.multiloader',
    title: '模组 · 四加载器工程生成器',
    kind: 'mod',
    status: 'planned',
    summary: '同一套表单生成 Fabric、Forge、NeoForge、Quilt 四种加载器工程，包含元数据、入口类与构建脚本。',
    boundary: 'src/shared/modules/modproject.ts + 各加载器官方模板契约',
    capabilities: ['Fabric', 'Forge', 'NeoForge', 'Quilt', '1.21.1 / 1.21.11 工程档案'],
    entry: 'mod'
  },
  {
    id: 'ai.assistant',
    title: 'AI · 跨工作台开发助手',
    kind: 'assistant',
    status: 'available',
    summary: '接入用户自备的 OpenAI 兼容模型服务，读取当前工作台文本上下文并给出中文开发建议。',
    boundary: 'src/main/aiClient.ts + src/main/aiConfigStore.ts + 独立 AI 助手页面',
    capabilities: ['自定义 Base URL', 'API Key 本机加密保存', '模型名称配置', '当前项目上下文', '连接测试'],
    entry: 'assistant'
  },
  {
    id: 'data-pack.loot-table',
    title: '数据包 · 战利品表编辑器',
    kind: 'data-pack',
    status: 'planned',
    summary: '规划通过表单编辑方块掉落、生物掉落与宝箱战利品表，复用同一套版本档案和导出管线。',
    boundary: '预留 data/<namespace>/loot_table/ 输出契约与独立编辑器入口',
    capabilities: ['掉落池与随机权重', '条件与函数', '导出前结构校验']
  },
  {
    id: 'data-pack.advancement',
    title: '数据包 · 进度编辑器',
    kind: 'data-pack',
    status: 'planned',
    summary: '规划可视化编排进度树、触发条件与奖励，适合制作自定义挑战或任务线。',
    boundary: '预留 data/<namespace>/advancement/ 输出契约与独立编辑器入口',
    capabilities: ['进度树布局', '触发器字段说明', '奖励配置']
  },
  {
    id: 'data-pack.worldgen',
    title: '数据包 · 世界生成编辑器',
    kind: 'data-pack',
    status: 'planned',
    summary: '规划可视化编辑维度、生物群系、地物与噪声设置，并沿用同一套版本档案和导出管线。',
    boundary: '预留 data/<namespace>/worldgen/ 输出契约与独立编辑器入口',
    capabilities: ['维度与生物群系', '地物与噪声', '结构集引用']
  },
  {
    id: 'data-pack.structure',
    title: '数据包 · 自定义结构生成',
    kind: 'data-pack',
    status: 'planned',
    summary: '规划结构模板、拼图池与结构集编辑，支持从结构方块导出的 .nbt 文件建立数据包结构。',
    boundary: '预留 data/<namespace>/structure/ 与 worldgen/structure 输出契约',
    capabilities: ['结构模板引用', '拼图池与处理器', '结构集']
  },
  {
    id: 'data-pack.trade',
    title: '数据包 · 村民交易编辑器',
    kind: 'data-pack',
    status: 'planned',
    summary: '规划交易集与村民交易数据编辑，支持多职业、等级与交易列表复用。',
    boundary: '预留 data/<namespace>/trade_set/ 与 villager_trade/ 输出契约',
    capabilities: ['交易集', '等级与价格', '交易列表复用']
  },
  {
    id: 'data-pack.environment',
    title: '数据包 · 环境属性编辑器',
    kind: 'data-pack',
    status: 'planned',
    summary: '规划环境属性数据编辑，用于控制维度环境效果与客户端表现。',
    boundary: '预留 data/<namespace>/environment/ 输出契约',
    capabilities: ['环境属性字段', '维度关联', '版本分支校验']
  },
  {
    id: 'data-pack.recipe-types',
    title: '数据包 · 数据模板',
    kind: 'data-pack',
    status: 'available',
    summary: '从熔炉配方、拼图结构等示例开始，填写参数并预览每个输出文件。可选模板随 Java 版版本变化。',
    boundary: 'src/shared/domain/lab/ + 数据包导出',
    capabilities: ['熔炉、高炉、烟熏炉与营火', '切石机与锻造', '世界生成与结构引用', '多文件 JSON 预览', '随 .mcstudio 保存草稿'],
    entry: 'lab'
  },
  {
    id: 'data-pack.function',
    title: '数据包 · 函数与标签编辑器',
    kind: 'data-pack',
    status: 'available',
    summary: '编辑 .mcfunction 函数文件，支持注释、宏与前导斜杠校验，并生成 load/tick 函数标签。',
    boundary: 'data/<namespace>/function(s)/ 与 data/minecraft/tags/function(s)/ 输出契约',
    capabilities: ['函数文件编辑', 'load / tick 标签', '宏与参数检查', '1.21 前后目录切换'],
    entry: 'functions'
  }
]

export const AVAILABLE_EXTENSIONS = EXTENSIONS.filter((item) => item.status === 'available')
export const PLANNED_EXTENSIONS = EXTENSIONS.filter((item) => item.status === 'planned')

export const EXTENSION_KIND_LABEL: Record<ExtensionKind, string> = {
  'data-pack': '数据包',
  'resource-pack': '资源包',
  'server-plugin': '服务端插件',
  mod: '模组',
  assistant: 'AI 助手'
}

export function getExtension(id: string): StudioExtension | undefined {
  return EXTENSIONS.find((item) => item.id === id)
}
