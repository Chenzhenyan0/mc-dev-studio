import { assertSafeRelativePath } from '../shared/domain/paths'
import { compileFunction, functionId, functionPathForVersion, functionTagPathForVersion } from '../shared/domain/functions'
import { compileRecipe, recipePathForVersion } from '../shared/domain/recipe'
import { preservedFilePaths, projectFunctions, validateProject } from '../shared/domain/project'
import type { Project } from '../shared/domain/types'
import { buildPackMetaRecord } from '../shared/minecraft/packmeta'
import { validatePackMetaAgainstSchema, validateRecipeAgainstSchema } from '../shared/minecraft/schemas'

export interface BuiltPack {
  files: Map<string, Buffer>
  generatedPaths: string[]
  preservedPaths: string[]
}

function jsonBuffer(value: unknown): Buffer {
  return Buffer.from(JSON.stringify(value, null, 2) + '\n', 'utf8')
}

/** Compile a project into the exact set of files that will be written to disk or ZIP. */
export function buildPack(project: Project): BuiltPack {
  const validation = validateProject(project)
  if (validation.errors.length > 0) {
    const head = validation.errors.slice(0, 3).map((issue) => issue.message).join('；')
    const more = validation.errors.length > 3 ? `；另有 ${validation.errors.length - 3} 个问题` : ''
    throw new Error(`数据包尚未通过校验，无法导出：${head}${more}`)
  }
  const files = new Map<string, Buffer>()
  const generatedPaths: string[] = []
  const meta = buildPackMetaRecord(project.version, project.description)
  const metaValidation = validatePackMetaAgainstSchema(meta, project.version)
  if (!metaValidation.valid) throw new Error(`内部错误：pack.mcmeta 未通过 Schema 校验：${metaValidation.errors.join('；')}`)
  files.set('pack.mcmeta', jsonBuffer(meta))
  generatedPaths.push('pack.mcmeta')

  for (const recipe of project.recipes) {
    const compiled = compileRecipe(recipe, project.version)
    if (!compiled.json) throw new Error(`配方 ${recipe.namespace}:${recipe.name} 无效：${compiled.errors.map((issue) => issue.message).join('；')}`)
    const schemaResult = validateRecipeAgainstSchema(compiled.json, project.version)
    if (!schemaResult.valid) throw new Error(`配方 ${recipe.namespace}:${recipe.name} 未通过 Schema 校验：${schemaResult.errors.join('；')}`)
    const rel = assertSafeRelativePath(recipePathForVersion(recipe, project.version))
    if (files.has(rel)) throw new Error(`导出路径重复：${rel}`)
    files.set(rel, jsonBuffer(compiled.json))
    generatedPaths.push(rel)
  }

  for (const draft of validation.lab) {
    for (const file of draft.files) {
      const rel = assertSafeRelativePath(file.path)
      if (files.has(rel)) throw new Error(`导出路径重复：${rel}`)
      files.set(rel, jsonBuffer(file.json))
      generatedPaths.push(rel)
    }
  }

  const functions = projectFunctions(project)
  for (const fn of functions) {
    const compiled = compileFunction(fn, project.version)
    if (compiled.errors.length > 0) throw new Error(`函数 ${fn.namespace}:${fn.name} 无效：${compiled.errors.map((issue) => issue.message).join('；')}`)
    const rel = assertSafeRelativePath(functionPathForVersion(fn, project.version))
    if (files.has(rel)) throw new Error(`导出路径重复：${rel}`)
    files.set(rel, Buffer.from(compiled.content, 'utf8'))
    generatedPaths.push(rel)
  }

  for (const role of ['load', 'tick'] as const) {
    const values = functions.filter((fn) => fn[role]).map(functionId)
    if (values.length === 0) continue
    const rel = assertSafeRelativePath(functionTagPathForVersion(role, project.version))
    if (files.has(rel)) throw new Error(`导出路径重复：${rel}`)
    let tag: Record<string, unknown> = {}
    if (project.imported?.ownedFunctionPaths?.includes(rel)) {
      const raw = project.imported.files[rel]
      if (raw) {
        try {
          const parsed = JSON.parse(Buffer.from(raw, 'base64').toString('utf8'))
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) tag = parsed as Record<string, unknown>
        } catch {
          // Keep a clean tag object if the imported file cannot be parsed; validation reports the issue separately.
        }
      }
    }
    const extras = project.imported?.functionTagExtras?.[role] ?? []
    const seen = new Set<string>()
    const merged: unknown[] = []
    for (const item of [...extras, ...values]) {
      const key = typeof item === 'string' ? item : JSON.stringify(item)
      if (seen.has(key)) continue
      seen.add(key)
      merged.push(item)
    }
    tag.values = merged
    files.set(rel, jsonBuffer(tag))
    generatedPaths.push(rel)
  }

  const preservedPaths: string[] = []
  if (project.imported) {
    for (const rel of preservedFilePaths(project)) {
      if (!files.has(rel)) {
        const safeRel = assertSafeRelativePath(rel)
        const encoded = project.imported.files[rel]
        const data = Buffer.from(encoded, 'base64')
        files.set(safeRel, data)
        preservedPaths.push(safeRel)
      }
    }
  }
  return { files, generatedPaths, preservedPaths }
}
