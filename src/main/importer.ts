import type { FunctionDraft, Project, RecipeDraft } from '../shared/domain/types'
import { createId, isSafeRelativePath, validateFunctionName, validateNamespace, validateProjectName } from '../shared/domain/paths'
import { functionDirectoryForVersion, functionTagPathForVersion } from '../shared/domain/functions'
import { parseRecipeJson } from '../shared/domain/recipe'
import { getVersion } from '../shared/minecraft/versions'
import {
  detectCompatibleVersions,
  packMetaFormatText,
  parsePackMetaText
} from '../shared/minecraft/packmeta'

const JUNK_PREFIXES = ['__MACOSX/', '.Spotlight-V100/', '.Trashes/']

function isJunkEntry(path: string): boolean {
  if (JUNK_PREFIXES.some((prefix) => path.startsWith(prefix) || path === prefix.slice(0, -1))) return true
  const leaf = path.split('/').pop() ?? ''
  return leaf === '.DS_Store' || leaf === 'Thumbs.db'
}

/**
 * Accept a data pack at archive root, or unwrap a single enclosing folder
 * (the usual result of zipping a data-pack folder directly).
 */
export function normalizePackEntries(input: Map<string, Buffer>): Map<string, Buffer> {
  if (input.has('pack.mcmeta')) return input
  const candidates = new Set<string>()
  for (const path of input.keys()) {
    if (isJunkEntry(path)) continue
    const slash = path.indexOf('/')
    if (slash > 0 && path.slice(slash + 1) === 'pack.mcmeta') candidates.add(path.slice(0, slash))
  }
  if (candidates.size !== 1) {
    throw new Error('未找到 pack.mcmeta，这不是有效的数据包。若 ZIP 外层多包了一层文件夹，里面应只有一个数据包。')
  }
  const prefix = [...candidates][0]
  const out = new Map<string, Buffer>()
  for (const [path, data] of input) {
    if (isJunkEntry(path) && !path.startsWith(`${prefix}/`)) continue
    if (!path.startsWith(`${prefix}/`)) throw new Error(`ZIP 中同时包含数据包以外的文件：${path}`)
    const rel = path.slice(prefix.length + 1)
    if (!isSafeRelativePath(rel)) throw new Error(`数据包内包含不安全的路径：${path}`)
    if (out.has(rel)) throw new Error(`数据包内存在重名文件：${rel}`)
    out.set(rel, data)
  }
  return out
}

function projectNameFromSource(sourceName: string): string {
  const trimmed = sourceName.trim()
  if (trimmed && !validateProjectName(trimmed)) return trimmed
  return '导入的数据包'
}

/** Convert validated data-pack files into an editable project, preserving unsupported files byte-for-byte. */
export function buildImportedProject(rawFiles: Map<string, Buffer>, sourcePath: string, sourceName: string): Project {
  const files = normalizePackEntries(rawFiles)
  const metaBuffer = files.get('pack.mcmeta')
  if (!metaBuffer) throw new Error('未找到 pack.mcmeta，这不是有效的数据包。')
  const meta = parsePackMetaText(metaBuffer.toString('utf8'))
  const candidates = detectCompatibleVersions(meta)
  if (candidates.length === 0) {
    throw new Error(`数据包格式为 ${packMetaFormatText(meta)}，不在当前支持的 Minecraft Java 版 1.13–26.4.1 范围内，无法安全编辑。`)
  }
  const version = candidates[candidates.length - 1]
  const profile = getVersion(version)
  if (!profile) throw new Error('无法确定数据包的目标版本。')
  const namespaces = new Set<string>()
  const recipes: RecipeDraft[] = []
  const ownedRecipePaths: string[] = []
  const functions: FunctionDraft[] = []
  const ownedFunctionPaths: string[] = []
  const functionTagExtras: { load: unknown[]; tick: unknown[] } = { load: [], tick: [] }
  const skipped: Array<{ path: string; reason: string }> = []
  const recipeRegex = new RegExp(`^data/([^/]+)/${profile.recipeDir}/(.+)\\.json$`)
  const functionRegex = new RegExp(`^data/([^/]+)/${functionDirectoryForVersion(version)}/(.+)\\.mcfunction$`)

  for (const path of [...files.keys()].sort((a, b) => a.localeCompare(b, 'en'))) {
    const dataMatch = /^data\/([^/]+)\//.exec(path)
    if (dataMatch && !validateNamespace(dataMatch[1])) namespaces.add(dataMatch[1])
    const recipeMatch = recipeRegex.exec(path)
    if (!recipeMatch) continue
    const namespace = recipeMatch[1]
    const name = recipeMatch[2]
    const buffer = files.get(path)!
    let value: unknown
    try {
      value = JSON.parse(buffer.toString('utf8').replace(/^\uFEFF/, ''))
    } catch {
      skipped.push({ path, reason: 'JSON 语法有误，已原样保留' })
      continue
    }
    const parsed = parseRecipeJson(namespace, name, value, version)
    if (parsed.ok) {
      recipes.push(parsed.recipe)
      ownedRecipePaths.push(path)
      namespaces.add(parsed.recipe.namespace)
    } else {
      skipped.push({ path, reason: parsed.reason })
    }
  }

  const functionByKey = new Map<string, FunctionDraft>()
  for (const path of [...files.keys()].sort((a, b) => a.localeCompare(b, 'en'))) {
    const match = functionRegex.exec(path)
    if (!match) continue
    const namespace = match[1]
    const name = match[2]
    if (validateNamespace(namespace) || validateFunctionName(name)) {
      skipped.push({ path, reason: '函数路径不符合命名规则，已原样保留' })
      continue
    }
    const fn: FunctionDraft = {
      id: createId('function'),
      namespace,
      name,
      content: files.get(path)!.toString('utf8'),
      load: false,
      tick: false,
      sourcePath: path
    }
    functions.push(fn)
    ownedFunctionPaths.push(path)
    functionByKey.set(`${namespace}:${name}`, fn)
    namespaces.add(namespace)
  }

  for (const role of ['load', 'tick'] as const) {
    const tagPath = functionTagPathForVersion(role, version)
    const buffer = files.get(tagPath)
    if (!buffer) continue
    try {
      const parsed: unknown = JSON.parse(buffer.toString('utf8').replace(/^\uFEFF/, ''))
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || !Array.isArray((parsed as { values?: unknown }).values)) {
        throw new Error('tag values missing')
      }
      ownedFunctionPaths.push(tagPath)
      for (const entry of (parsed as { values: unknown[] }).values) {
        if (typeof entry === 'string') {
          const fn = functionByKey.get(entry)
          if (fn) {
            fn[role] = true
            continue
          }
        }
        functionTagExtras[role].push(entry)
      }
    } catch {
      skipped.push({ path: tagPath, reason: '函数标签 JSON 无法解析，已原样保留' })
    }
  }

  if (namespaces.size === 0) namespaces.add('custom')
  const projectName = projectNameFromSource(sourceName)
  const description = meta.description.trim()
    ? meta.description.trim().slice(0, 256)
    : `${projectName} · 导入的数据包`
  const encodedFiles: Record<string, string> = {}
  for (const path of [...files.keys()].sort((a, b) => a.localeCompare(b, 'en'))) {
    if (!isSafeRelativePath(path)) continue
    encodedFiles[path] = files.get(path)!.toString('base64')
  }
  return {
    format: 'mc-dev-studio-project',
    schemaVersion: 1,
    name: projectName,
    description,
    version,
    namespaces: [...namespaces].sort((a, b) => a.localeCompare(b, 'en')),
    recipes,
    functions,
    imported: {
      sourcePath,
      sourceName,
      meta: {
        packFormat: meta.packFormat,
        minFormat: meta.minFormat,
        maxFormat: meta.maxFormat,
        description: meta.description
      },
      ownedRecipePaths,
      ownedFunctionPaths,
      functionTagExtras,
      files: encodedFiles,
      skipped
    }
  }
}
