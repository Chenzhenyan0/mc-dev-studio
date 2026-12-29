import {
  RESERVED_WINDOWS_NAME,
  createId,
  isSafeRelativePath,
  validateDescription,
  validateNamespace,
  validateProjectName
} from './paths'
import { compileRecipe, recipePathForVersion } from './recipe'
import type { Project, ProjectIssue, ProjectValidation, RecipeDraft, RecipeKind } from './types'
import { DEFAULT_VERSION, getVersion } from '../minecraft/versions'

export function createSampleProject(version = DEFAULT_VERSION): Project {
  return {
    format: 'mc-dev-studio-project',
    schemaVersion: 1,
    name: '紫晶工坊',
    description: '紫水晶与金苹果的离线示例数据包',
    version,
    namespaces: ['workshop'],
    recipes: [
      {
        id: 'sample-amethyst-golden-apple',
        namespace: 'workshop',
        name: 'amethyst_golden_apple',
        kind: 'shaped',
        slots: [
          '', 'minecraft:amethyst_shard', '',
          'minecraft:amethyst_shard', 'minecraft:apple', 'minecraft:amethyst_shard',
          '', 'minecraft:amethyst_shard', ''
        ],
        result: 'minecraft:golden_apple',
        count: 1,
        group: '',
        category: 'misc',
        showNotification: true
      },
      {
        id: 'sample-gold-block-compact',
        namespace: 'workshop',
        name: 'gold_block_compact',
        kind: 'shapeless',
        slots: Array<string>(9).fill('minecraft:gold_ingot'),
        result: 'minecraft:gold_block',
        count: 1,
        group: 'storage_blocks',
        category: 'building',
        showNotification: true
      }
    ]
  }
}

export function createEmptyProject(version = DEFAULT_VERSION): Project {
  return {
    format: 'mc-dev-studio-project',
    schemaVersion: 1,
    name: '我的数据包',
    description: '我的 Java 版数据包',
    version,
    namespaces: ['custom'],
    recipes: []
  }
}

function uniqueName(base: string, namespace: string, recipes: RecipeDraft[]): string {
  const existing = new Set(recipes.filter((recipe) => recipe.namespace === namespace).map((recipe) => recipe.name))
  if (!existing.has(base)) return base
  for (let i = 2; i < 10000; i++) {
    const suffix = `_${i}`
    const candidate = `${base.slice(0, 80 - suffix.length)}${suffix}`
    if (!existing.has(candidate)) return candidate
  }
  return `${base.slice(0, 60)}_${createId('n').slice(-8)}`
}

export function createBlankRecipe(namespace: string, existing: RecipeDraft[], kind: RecipeKind = 'shaped'): RecipeDraft {
  return {
    id: createId('recipe'),
    namespace,
    name: uniqueName('new_recipe', namespace, existing),
    kind,
    slots: Array<string>(9).fill(''),
    result: '',
    count: 1,
    group: '',
    category: 'misc',
    showNotification: true
  }
}

export function duplicateRecipeDraft(source: RecipeDraft, all: RecipeDraft[]): RecipeDraft {
  const segments = source.name.split('/')
  const last = segments.pop() ?? 'recipe'
  const suffix = '_copy'
  segments.push(`${last.slice(0, 80 - suffix.length)}${suffix}`)
  const baseName = segments.join('/')
  return {
    ...source,
    id: createId('recipe'),
    name: uniqueName(baseName, source.namespace, all),
    slots: [...source.slots],
    sourcePath: undefined
  }
}

/** Original imported files that are not regenerated and must survive untouched. */
export function preservedFilePaths(project: Project): string[] {
  if (!project.imported) return []
  const owned = new Set(project.imported.ownedRecipePaths)
  return Object.keys(project.imported.files).filter((path) => path !== 'pack.mcmeta' && !owned.has(path))
}

export function validateProject(project: Project): ProjectValidation {
  const issues: ProjectIssue[] = []
  const add = (severity: 'error' | 'warning', code: string, path: string, message: string, recipeId?: string) => {
    issues.push({ severity, code, path, message, recipeId })
  }
  const profile = getVersion(project.version)
  if (!profile) add('error', 'version', 'version', `不支持的游戏版本“${project.version}”，请选择 Java 版 1.13–26.4.1 中的一个正式版。`)
  const nameError = validateProjectName(project.name)
  if (nameError) add('error', 'project-name', 'name', nameError)
  const descError = validateDescription(project.description)
  if (descError) add('error', 'description', 'description', descError)

  if (!Array.isArray(project.namespaces) || project.namespaces.length === 0) {
    add('error', 'namespaces-empty', 'namespaces', '至少保留一个命名空间，配方需要一个可用的命名空间。')
  } else {
    const seen = new Set<string>()
    project.namespaces.forEach((namespace, index) => {
      const error = validateNamespace(namespace)
      if (error) add('error', 'namespace-format', `namespaces.${index}`, `第 ${index + 1} 个命名空间：${error}`)
      if (seen.has(namespace)) add('error', 'namespace-duplicate', `namespaces.${index}`, `命名空间“${namespace}”重复了，请删除或用重命名区分。`)
      seen.add(namespace)
    })
  }

  if (project.imported) {
    for (const [path, encoded] of Object.entries(project.imported.files)) {
      if (!isSafeRelativePath(path)) add('error', 'imported-unsafe-path', 'imported.files', `导入时保留的文件路径不安全：${path}`)
      if (typeof encoded !== 'string' || !/^[A-Za-z0-9+/]*={0,2}$/.test(encoded)) add('error', 'imported-bad-base64', 'imported.files', `导入时保留的文件内容损坏：${path}`)
    }
  }

  const recipeIssues: Record<string, ProjectIssue[]> = {}
  const pathOwners = new Map<string, string[]>()
  const recipeById = new Map(project.recipes.map((recipe) => [recipe.id, recipe]))
  const preserved = new Set(preservedFilePaths(project))

  for (const recipe of project.recipes) {
    const local: ProjectIssue[] = []
    const compiled = compileRecipe(recipe, project.version)
    for (const issue of compiled.issues) {
      local.push({ ...issue, path: `recipe.${issue.path}`, recipeId: recipe.id })
    }
    if (project.namespaces.length > 0 && !project.namespaces.includes(recipe.namespace)) {
      local.push({
        severity: 'error',
        code: 'namespace-unmanaged',
        path: 'recipe.namespace',
        recipeId: recipe.id,
        message: `命名空间“${recipe.namespace || '（空）'}”尚未登记。请到“命名空间”页面添加它，或在配方基本信息里选择已有命名空间。`
      })
    }
    if (recipe.namespace === 'minecraft') {
      local.push({
        severity: 'warning',
        code: 'namespace-minecraft',
        path: 'recipe.namespace',
        recipeId: recipe.id,
        message: '正在使用原版命名空间 minecraft。自定义配方建议改用自己登记的命名空间，避免与其他数据包互相覆盖。'
      })
    }
    recipeIssues[recipe.id] = local
    issues.push(...local)
    if (!validateNamespace(recipe.namespace) && !recipe.name.startsWith('/') && !recipe.name.endsWith('/')) {
      const path = recipePathForVersion(recipe, project.version)
      if (!pathOwners.has(path)) pathOwners.set(path, [])
      pathOwners.get(path)!.push(recipe.id)
      if (preserved.has(path)) {
        local.push({
          severity: 'error',
          code: 'preserved-collision',
          path: 'recipe.name',
          recipeId: recipe.id,
          message: `路径 ${path} 已被导入数据包中未编辑的原始文件占用。为避免覆盖原始内容，请修改配方名或命名空间。`
        })
        issues.push(local[local.length - 1])
      }
    }
  }

  for (const [path, owners] of pathOwners) {
    if (owners.length < 2) continue
    for (const id of owners) {
      const target = recipeById.get(id)
      if (!target) continue
      const message = `配方保存路径重复：${path} 被 ${owners.length} 个配方同时使用。请修改配方名或命名空间。`
      const entry: ProjectIssue = { severity: 'error', code: 'duplicate-path', path: 'recipe.name', message, recipeId: id }
      recipeIssues[id].push(entry)
      issues.push(entry)
    }
  }

  const errors = issues.filter((issue) => issue.severity === 'error')
  const warnings = issues.filter((issue) => issue.severity === 'warning')
  return { issues, errors, warnings, recipeIssues }
}

export function normalizedProject(project: Project): Project {
  return JSON.parse(JSON.stringify(project)) as Project
}

export function nextAvailableNamespace(base: string, existing: string[]): string {
  const cleaned = base.trim() || 'custom'
  if (!existing.includes(cleaned)) return cleaned
  for (let i = 2; i < 1000; i++) {
    const candidate = `${cleaned}_${i}`
    if (!existing.includes(candidate) && !RESERVED_WINDOWS_NAME.test(candidate)) return candidate
  }
  return `${cleaned}_${Date.now().toString(36)}`
}
