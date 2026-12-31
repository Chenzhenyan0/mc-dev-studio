import { z } from 'zod'
import { LAB_LIMIT, templateFor } from './lab'
import { isSafeRelativePath } from './paths'
import type { Project } from './types'

const formatTupleSchema = z.object({
  major: z.number().int().nonnegative(),
  minor: z.number().int().nonnegative().optional()
}).strict()

const importedMetaSchema = z.object({
  packFormat: z.number().int().nonnegative().optional(),
  minFormat: formatTupleSchema.optional(),
  maxFormat: formatTupleSchema.optional(),
  description: z.string()
}).strict()

const importSkipSchema = z.object({ path: z.string(), reason: z.string() }).strict()

const importedSchema = z.object({
  sourcePath: z.string(),
  sourceName: z.string(),
  meta: importedMetaSchema,
  ownedRecipePaths: z.array(z.string()),
  ownedFunctionPaths: z.array(z.string()).optional(),
  functionTagExtras: z.object({
    load: z.array(z.unknown()).optional(),
    tick: z.array(z.unknown()).optional()
  }).strict().optional(),
  files: z.record(z.string(), z.string()),
  skipped: z.array(importSkipSchema)
}).strict()

const recipeSchema = z.object({
  id: z.string().min(1).max(160),
  namespace: z.string().max(128),
  name: z.string().max(512),
  kind: z.enum(['shaped', 'shapeless']),
  slots: z.array(z.string().max(256)).length(9),
  result: z.string().max(256),
  count: z.number().finite(),
  group: z.string().max(512),
  category: z.enum(['building', 'redstone', 'equipment', 'misc']),
  showNotification: z.boolean(),
  sourcePath: z.string().max(1024).optional()
}).strict()

const functionSchema = z.object({
  id: z.string().min(1).max(160),
  namespace: z.string().max(128),
  name: z.string().max(512),
  content: z.string().max(256 * 1024),
  load: z.boolean(),
  tick: z.boolean(),
  sourcePath: z.string().max(1024).optional()
}).strict()

const projectSchema = z.object({
  format: z.literal('mc-dev-studio-project'),
  schemaVersion: z.literal(1),
  name: z.string().max(512),
  description: z.string().max(2048),
  version: z.string().max(32),
  namespaces: z.array(z.string().max(512)).max(500),
  recipes: z.array(recipeSchema).max(5000),
  functions: z.array(functionSchema).max(5000).optional(),
  lab: z.array(z.object({
    id: z.string().min(1).max(160),
    kind: z.string().regex(/^[a-z0-9_]{1,40}$/),
    namespace: z.string().max(128),
    name: z.string().max(160),
    values: z.record(z.string().max(64), z.string().max(256))
  }).strict()).max(LAB_LIMIT).optional(),
  imported: importedSchema.optional()
}).strict()

export const MAX_PROJECT_RECIPES = 5000

export function serializeProject(project: Project): string {
  return JSON.stringify(project, null, 2) + '\n'
}

export function parseProjectFile(text: string): Project {
  let data: unknown
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    throw new Error('项目文件不是合法的 JSON，可能已损坏或不是 MC Dev Studio 保存的项目。')
  }
  const parsed = projectSchema.safeParse(data)
  if (!parsed.success) {
    throw new Error('项目文件字段不完整、格式不受支持，或来自不兼容的软件版本。请选择兼容的 .mcstudio 项目。')
  }
  const project = parsed.data as Project
  const ids = new Set<string>()
  for (const recipe of project.recipes) {
    if (ids.has(recipe.id)) throw new Error('项目文件包含重复的配方标识，无法安全打开。')
    ids.add(recipe.id)
  }
  const functionIds = new Set<string>()
  for (const fn of project.functions ?? []) {
    if (functionIds.has(fn.id)) throw new Error('项目文件包含重复的函数标识，无法安全打开。')
    functionIds.add(fn.id)
  }
  const labIds = new Set<string>()
  for (const draft of project.lab ?? []) {
    if (labIds.has(draft.id)) throw new Error('项目文件包含重复的数据模板标识。')
    labIds.add(draft.id)
    const template = templateFor(draft.kind)
    if (!template || Object.keys(draft.values).length !== template.fields.length || template.fields.some(f => !Object.hasOwn(draft.values, f.key))) {
      throw new Error('数据模板类型或字段不受支持，请使用与该项目兼容的软件版本。')
    }
  }
  if (project.imported) {
    const files = project.imported.files
    for (const [key, value] of Object.entries(files)) {
      if (!isSafeRelativePath(key)) throw new Error(`项目文件包含不安全的保留文件路径：${key}`)
      if (typeof value !== 'string' || !/^[A-Za-z0-9+/]*={0,2}$/.test(value)) throw new Error(`项目文件中的保留文件内容已损坏：${key}`)
    }
    if (!(project.imported.files['pack.mcmeta'] === undefined || typeof project.imported.files['pack.mcmeta'] === 'string')) {
      throw new Error('项目文件中的 pack.mcmeta 记录已损坏。')
    }
  }
  return project
}
