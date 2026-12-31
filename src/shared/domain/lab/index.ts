import { getVersion } from '../../minecraft/versions'
import { assertSafeRelativePath, createId, validateNamespace, validateRecipeName } from '../paths'
import type { Project, ProjectIssue } from '../types'
import { processingTemplates } from './processing'
import { worldTemplates } from './world'
import { modernTemplates } from './modern'
import type { LabDraft, LabTemplate } from './types'

export const LAB_TEMPLATES: LabTemplate[] = [...processingTemplates, ...worldTemplates, ...modernTemplates]
export const LAB_LIMIT = 500
export const templateFor = (kind: string) => LAB_TEMPLATES.find(item => item.kind === kind)

export function createLabDraft(template: LabTemplate, project: Project): LabDraft {
  const namespace = project.namespaces[0] ?? ''
  const used = new Set([...project.recipes, ...project.lab ?? []].filter(d => d.namespace === namespace).map(d => d.name))
  const base = `my_${template.kind}`
  let name = base
  for (let i = 2; used.has(name); i++) name = `${base}_${i}`
  return { id: createId('lab'), namespace, name, kind: template.kind, values: Object.fromEntries(template.fields.map(f => [f.key, f.initial])) }
}

export interface LabResult {
  id: string
  files: Array<{path: string; json: Record<string, unknown>}>
  issues: ProjectIssue[]
}

/** 预览与实际写入共用此结果。路径由模板决定，工程文件不能携带任意写入目标。 */
export function compileLab(project: Project, occupied: Iterable<string>): LabResult[] {
  if (!project.lab?.length) return []
  const profile = getVersion(project.version)
  const owners = new Map<string, LabResult | null>()
  const directories = new Set<string>()
  function reserve(path: string, owner: LabResult | null) {
    const normalized = path.replaceAll('\\', '/').toLowerCase()
    const parts = normalized.split('/')
    let parent = ''
    for (const part of parts.slice(0, -1)) {
      parent = parent ? `${parent}/${part}` : part
      directories.add(parent)
      if (owner && owners.has(parent)) conflict(owner, owners.get(parent), parent)
    }
    if (owner && (owners.has(normalized) || directories.has(normalized))) conflict(owner, owners.get(normalized), normalized)
    if (!owners.has(normalized)) owners.set(normalized, owner)
  }
  function conflict(current: LabResult, other: LabResult | null | undefined, path: string) {
    for (const item of new Set([current, other])) {
      if (item) item.issues.push({ severity: 'error', code: 'lab-collision', path: `lab.${item.id}.name`, message: `数据模板与其他文件或目录冲突：${path}。请修改资源名，原文件不会被覆盖。` })
    }
  }
  for (const path of occupied) reserve(path, null)
  const ids = new Set<string>()
  return project.lab.map(draft => {
    const result: LabResult = { id: draft.id, files: [], issues: [] }
    const template = templateFor(draft.kind)
    try {
      if (!draft.id || ids.has(draft.id)) throw new Error('模板标识重复或缺失。')
      ids.add(draft.id)
      if (ids.size > LAB_LIMIT) throw new Error(`每个项目最多有 ${LAB_LIMIT} 个数据模板。`)
      if (!template) throw new Error('未知模板类型，请使用支持该模板的版本。')
      if (!profile || !template.supports(profile)) throw new Error(`此模板仅支持 ${template.versions}。请调整数据包版本或移除模板。`)
      if (validateNamespace(draft.namespace) || !project.namespaces.includes(draft.namespace)) throw new Error('请选择已登记的命名空间。')
      const nameError = validateRecipeName(draft.name)
      if (nameError) throw new Error(nameError.replaceAll('配方名', '资源名'))
      for (const field of template.fields) {
        const value = draft.values[field.key]
        if (typeof value !== 'string' || !value.trim() || value.length > 256) throw new Error(`请填写${field.label}（最多 256 字符）。`)
        if (field.options && !field.options.some(item => item.value === value)) throw new Error(`${field.label}不在可选范围内。`)
      }
      if (Object.keys(draft.values).length !== template.fields.length) throw new Error('存在模板未声明的字段。')
      result.files = template.build(draft, profile).map(file => ({
        path: assertSafeRelativePath(`data/${draft.namespace}/${file.directory}/${draft.name}.json`), json: file.json
      }))
      if (!result.files.length) throw new Error('此模板未生成文件。')
      for (const file of result.files) reserve(file.path, result)
      if (draft.namespace === 'minecraft') result.issues.push({ severity: 'warning', code: 'lab-vanilla', path: `lab.${draft.id}.namespace`, message: '使用 minecraft 命名空间会影响同名原版资源，请确认这是预期行为。' })
    } catch (err) {
      result.issues.push({ severity: 'error', code: 'lab-invalid', path: `lab.${draft.id}`, message: `${template?.title ?? '数据模板'} · ${draft.name || '未命名'}：${err instanceof Error ? err.message : '模板参数无效。'}` })
    }
    return result
  })
}
