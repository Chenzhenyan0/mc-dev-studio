import { create } from 'zustand'
import { createLabDraft, LAB_LIMIT, templateFor } from '../../shared/domain/lab'
import type { LabDraft } from '../../shared/domain/lab/types'
import { getVersion } from '../../shared/minecraft/versions'
import type { FunctionDraft, Project, RecipeDraft, RecipeKind } from '../../shared/domain/types'
import { createId, validateNamespace } from '../../shared/domain/paths'
import { recipePathForVersion } from '../../shared/domain/recipe'
import { createBlankFunction, createBlankRecipe, createEmptyProject, createSampleProject, duplicateFunctionDraft, duplicateRecipeDraft, projectFunctions } from '../../shared/domain/project'
import { createResourcePackProject, itemTextureDefaultName, type ImageAsset, type ResourcePackProject, type TextureOverride } from '../../shared/modules/resourcepack'
import { createPluginProject, type PluginCommandDefinition, type PluginProjectConfig } from '../../shared/modules/pluginproject'
import { createModProject, modProfile, type ModLoader, type ModProjectConfig } from '../../shared/modules/modproject'
import { DEFAULT_VERSION } from '../../shared/minecraft/versions'

export type View = 'lab' | 'recipes' | 'functions' | 'namespaces' | 'settings' | 'extensions'
export type PreviewTab = 'recipe' | 'meta'
export type ModuleKind = 'datapack' | 'resourcepack' | 'plugin' | 'mod' | 'assistant' | 'extensions'

export interface DataPackInstance {
  id: string
  project: Project
  revision: number
  savedRevision: number
  projectPath: string | null
  lastSavedAt: string | null
  activeRecipeId: string | null
  activeFunctionId: string | null
  activeLabId: string | null
  view: View
  previewTab: PreviewTab
}

export interface ToastItem {
  id: string
  kind: 'success' | 'error' | 'info'
  title: string
  message?: string
}

export interface NamespaceMutation {
  ok: boolean
  error?: string
}

interface StudioState {
  module: ModuleKind
  project: Project
  instances: DataPackInstance[]
  activeInstanceId: string
  resourceProject: ResourcePackProject
  pluginProject: PluginProjectConfig
  modProject: ModProjectConfig
  revision: number
  savedRevision: number
  projectPath: string | null
  lastSavedAt: string | null
  activeRecipeId: string | null
  activeFunctionId: string | null
  activeLabId: string | null
  view: View
  previewTab: PreviewTab
  toasts: ToastItem[]
  setModule: (module: ModuleKind) => void
  setView: (view: View) => void
  setPreviewTab: (tab: PreviewTab) => void
  selectRecipe: (id: string) => void
  selectFunction: (id: string) => void
  createInstance: (project?: Project, options?: { saved?: boolean; path?: string | null; savedAt?: string | null }) => string
  switchInstance: (id: string) => void
  closeInstance: (id: string) => void
  startNewProject: () => void
  replaceProject: (project: Project, options: { saved: boolean; path?: string | null; savedAt?: string | null }) => void
  updateProject: (updater: (project: Project) => Project) => void
  updateResourceProject: (updater: (project: ResourcePackProject) => ResourcePackProject) => void
  addTextureOverride: (itemId: string, image: ImageAsset, textureName?: string) => string | null
  updateTextureOverride: (id: string, patch: Partial<TextureOverride>) => void
  removeTextureOverride: (id: string) => void
  updatePluginProject: (patch: Partial<PluginProjectConfig>) => void
  addPluginCommand: () => void
  updatePluginCommand: (index: number, patch: Partial<PluginCommandDefinition>) => void
  removePluginCommand: (index: number) => void
  updateModProject: (patch: Partial<ModProjectConfig>) => void
  setModLoader: (loader: ModLoader) => void
  updateRecipe: (id: string, patch: Partial<RecipeDraft>) => void
  setSlot: (id: string, index: number, value: string) => void
  addRecipe: (kind?: RecipeKind) => string | null
  duplicateRecipe: (id: string) => string | null
  deleteRecipe: (id: string) => void
  addFunction: () => string | null
  duplicateFunction: (id: string) => string | null
  updateFunction: (id: string, patch: Partial<FunctionDraft>) => void
  deleteFunction: (id: string) => void
  addLab: (kind: string) => void
  selectLab: (id: string | null) => void
  updateLab: (id: string, patch: Partial<Pick<LabDraft, 'namespace' | 'name' | 'values'>>) => void
  deleteLab: (id: string) => void
  addNamespace: (raw: string) => NamespaceMutation
  renameNamespace: (oldName: string, raw: string) => NamespaceMutation
  deleteNamespace: (name: string) => NamespaceMutation
  markSaved: (path: string, revisionAtSave: number, savedAt: string) => void
  toast: (kind: ToastItem['kind'], title: string, message?: string) => void
  dismissToast: (id: string) => void
}

function cloneProject(project: Project): Project {
  return JSON.parse(JSON.stringify(project)) as Project
}

function initialView(project: Project): View {
  return !project.recipes.length && project.lab?.length ? 'lab' : 'recipes'
}

function instanceRecord(project: Project, options: { saved?: boolean; path?: string | null; savedAt?: string | null } = {}): DataPackInstance {
  const saved = Boolean(options.saved)
  return {
    id: createId('instance'),
    project: cloneProject(project),
    revision: saved ? 0 : 1,
    savedRevision: 0,
    projectPath: options.path ?? null,
    lastSavedAt: saved ? (options.savedAt ?? new Date().toISOString()) : null,
    activeRecipeId: project.recipes[0]?.id ?? null,
    activeFunctionId: projectFunctions(project)[0]?.id ?? null,
    activeLabId: project.lab?.[0]?.id ?? null,
    view: initialView(project),
    previewTab: 'recipe'
  }
}

function snapshotInstance(state: StudioState): DataPackInstance {
  return {
    id: state.activeInstanceId,
    project: cloneProject(state.project),
    revision: state.revision,
    savedRevision: state.savedRevision,
    projectPath: state.projectPath,
    lastSavedAt: state.lastSavedAt,
    activeRecipeId: state.activeRecipeId,
    activeFunctionId: state.activeFunctionId,
    activeLabId: state.activeLabId,
    view: state.view,
    previewTab: state.previewTab
  }
}

function toastId(): string {
  return `toast-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

const initialProject = createSampleProject()
const initialInstance = instanceRecord(initialProject)

export const useStudio = create<StudioState>()((set, get) => ({
  module: 'datapack',
  project: initialProject,
  instances: [initialInstance],
  activeInstanceId: initialInstance.id,
  resourceProject: createResourcePackProject(DEFAULT_VERSION),
  pluginProject: createPluginProject('1.21.11'),
  modProject: createModProject('fabric', '1.21.11'),
  revision: 0,
  savedRevision: 0,
  projectPath: null,
  lastSavedAt: null,
  activeRecipeId: 'sample-amethyst-golden-apple',
  activeFunctionId: null,
  activeLabId: null,
  view: 'recipes',
  previewTab: 'recipe',
  toasts: [],

  setModule: (module) => set({ module, view: 'recipes', previewTab: module === 'datapack' ? 'recipe' : 'meta' }),

  setView: (view) => set({ view, previewTab: view === 'settings' || view === 'functions' ? 'meta' : view === 'lab' ? 'recipe' : get().previewTab }),

  setPreviewTab: (previewTab) => set({ previewTab }),

  selectRecipe: (id) => {
    if (!get().project.recipes.some((recipe) => recipe.id === id)) return
    set({ activeRecipeId: id, view: 'recipes', previewTab: 'recipe' })
  },

  selectFunction: (id) => {
    if (!projectFunctions(get().project).some((fn) => fn.id === id)) return
    set({ activeFunctionId: id, view: 'functions', previewTab: 'meta' })
  },

  createInstance: (project = createEmptyProject(), options = {}) => {
    const state = get()
    const current = snapshotInstance(state)
    const next = cloneProject(project)
    const record = instanceRecord(next, options)
    set({
      instances: [...state.instances.map((instance) => (instance.id === state.activeInstanceId ? current : instance)), record],
      activeInstanceId: record.id,
      project: next,
      revision: record.revision,
      savedRevision: 0,
      projectPath: record.projectPath,
      lastSavedAt: record.lastSavedAt,
      activeRecipeId: record.activeRecipeId,
      activeFunctionId: record.activeFunctionId,
      activeLabId: record.activeLabId,
      view: record.view,
      previewTab: 'recipe'
    })
    return record.id
  },

  switchInstance: (id) => {
    const state = get()
    if (id === state.activeInstanceId) return
    const target = state.instances.find((instance) => instance.id === id)
    if (!target) return
    const current = snapshotInstance(state)
    const project = cloneProject(target.project)
    set({
      instances: state.instances.map((instance) => (instance.id === state.activeInstanceId ? current : instance)),
      activeInstanceId: target.id,
      project,
      revision: target.revision,
      savedRevision: target.savedRevision,
      projectPath: target.projectPath,
      lastSavedAt: target.lastSavedAt,
      activeRecipeId: target.activeRecipeId,
      activeFunctionId: target.activeFunctionId,
      activeLabId: target.activeLabId,
      view: target.view,
      previewTab: target.previewTab
    })
  },

  closeInstance: (id) => {
    const state = get()
    const current = snapshotInstance(state)
    const withCurrent = state.instances.map((instance) => (instance.id === state.activeInstanceId ? current : instance))
    const closingIndex = withCurrent.findIndex((instance) => instance.id === id)
    if (closingIndex < 0) return
    const remaining = withCurrent.filter((instance) => instance.id !== id)
    if (remaining.length === 0) {
      const project = createEmptyProject()
      const record = instanceRecord(project)
      set({
        instances: [record],
        activeInstanceId: record.id,
        project,
        revision: record.revision,
        savedRevision: 0,
        projectPath: null,
        lastSavedAt: null,
        activeRecipeId: null,
        activeFunctionId: null,
        activeLabId: null,
        view: 'recipes',
        previewTab: 'recipe'
      })
      return
    }
    if (id !== state.activeInstanceId) {
      set({ instances: remaining })
      return
    }
    const next = remaining[Math.min(closingIndex, remaining.length - 1)]
    const project = cloneProject(next.project)
    set({
      instances: remaining,
      activeInstanceId: next.id,
      project,
      revision: next.revision,
      savedRevision: next.savedRevision,
      projectPath: next.projectPath,
      lastSavedAt: next.lastSavedAt,
      activeRecipeId: next.activeRecipeId,
      activeFunctionId: next.activeFunctionId,
      activeLabId: next.activeLabId,
      view: next.view,
      previewTab: next.previewTab
    })
  },

  startNewProject: () => {
    get().createInstance(createEmptyProject())
  },

  replaceProject: (input, options) => {
    const state = get()
    const project = cloneProject(input)
    const saved = options.saved
    const active = {
      ...snapshotInstance(state),
      project,
      revision: saved ? 0 : 1,
      savedRevision: 0,
      projectPath: options.path ?? null,
      lastSavedAt: saved ? (options.savedAt ?? new Date().toISOString()) : null,
      activeRecipeId: project.recipes[0]?.id ?? null,
      activeFunctionId: projectFunctions(project)[0]?.id ?? null,
      activeLabId: project.lab?.[0]?.id ?? null,
      view: initialView(project),
      previewTab: 'recipe' as const
    }
    set({
      project,
      revision: saved ? 0 : 1,
      savedRevision: 0,
      projectPath: options.path ?? null,
      lastSavedAt: saved ? (options.savedAt ?? new Date().toISOString()) : null,
      activeRecipeId: project.recipes[0]?.id ?? null,
      activeFunctionId: projectFunctions(project)[0]?.id ?? null,
      activeLabId: project.lab?.[0]?.id ?? null,
      view: active.view,
      previewTab: 'recipe',
      instances: state.instances.map((instance) => (instance.id === state.activeInstanceId ? active : instance))
    })
  },

  updateProject: (updater) => {
    const state = get()
    const next = updater(state.project)
    if (next === state.project) return
    set({ project: next, revision: state.revision + 1 })
  },

  updateResourceProject: (updater) => set((state) => ({ resourceProject: updater(state.resourceProject) })),

  addTextureOverride: (itemId, image, textureName) => {
    const state = get()
    if (state.resourceProject.overrides.some((item) => item.itemId === itemId)) {
      return null
    }
    const base = textureName ?? itemTextureDefaultName(itemId)
    const used = new Set(state.resourceProject.overrides.map((item) => item.textureName))
    let name = base
    for (let i = 2; used.has(name); i++) name = `${base}_${i}`
    const override: TextureOverride = { id: createId('texture'), itemId, textureName: name, image }
    set((current) => ({ resourceProject: { ...current.resourceProject, overrides: [...current.resourceProject.overrides, override] } }))
    return override.id
  },

  updateTextureOverride: (id, patch) => set((state) => ({
    resourceProject: {
      ...state.resourceProject,
      overrides: state.resourceProject.overrides.map((item) => (item.id === id ? { ...item, ...patch } : item))
    }
  })),

  removeTextureOverride: (id) => set((state) => ({
    resourceProject: { ...state.resourceProject, overrides: state.resourceProject.overrides.filter((item) => item.id !== id) }
  })),

  updatePluginProject: (patch) => set((state) => ({ pluginProject: { ...state.pluginProject, ...patch } })),

  addPluginCommand: () => set((state) => {
    const existing = new Set(state.pluginProject.commands.map((command) => command.name))
    let name = 'new_command'
    for (let i = 2; existing.has(name); i++) name = `new_command_${i}`
    return { pluginProject: { ...state.pluginProject, commands: [...state.pluginProject.commands, { name, description: '新的插件命令' }] } }
  }),

  updatePluginCommand: (index, patch) => set((state) => ({
    pluginProject: {
      ...state.pluginProject,
      commands: state.pluginProject.commands.map((command, i) => (i === index ? { ...command, ...patch } : command))
    }
  })),

  removePluginCommand: (index) => set((state) => ({
    pluginProject: { ...state.pluginProject, commands: state.pluginProject.commands.filter((_, i) => i !== index) }
  })),

  updateModProject: (patch) => set((state) => ({ modProject: { ...state.modProject, ...patch } })),

  setModLoader: (loader) => set((state) => {
    const currentVersion = state.modProject.minecraftVersion
    const nextVersion = modProfile(loader, currentVersion) ? currentVersion : (loader === 'fabric' ? '1.21.11' : '1.21.11')
    return { modProject: { ...state.modProject, loader, minecraftVersion: nextVersion } }
  }),

  updateRecipe: (id, patch) => {
    get().updateProject((project) => {
      let changed = false
      const recipes = project.recipes.map((recipe) => {
        if (recipe.id !== id) return recipe
        const next = { ...recipe, ...patch }
        const keys = Object.keys(patch) as Array<keyof RecipeDraft>
        changed = keys.some((key) => recipe[key] !== next[key])
        return changed ? next : recipe
      })
      return changed ? { ...project, recipes } : project
    })
  },

  setSlot: (id, index, value) => {
    get().updateProject((project) => {
      let changed = false
      const recipes = project.recipes.map((recipe) => {
        if (recipe.id !== id) return recipe
        if (recipe.slots[index] === value) return recipe
        changed = true
        const slots = [...recipe.slots]
        slots[index] = value
        return { ...recipe, slots }
      })
      return changed ? { ...project, recipes } : project
    })
  },

  addRecipe: (kind = 'shaped') => {
    const state = get()
    const active = state.project.recipes.find((recipe) => recipe.id === state.activeRecipeId)
    const namespace = active && state.project.namespaces.includes(active.namespace) ? active.namespace : state.project.namespaces[0]
    if (!namespace) {
      get().toast('error', '无法新建配方', '请先在“命名空间”页面添加一个命名空间。')
      return null
    }
    const recipe = createBlankRecipe(namespace, state.project.recipes, kind)
    get().updateProject((project) => ({ ...project, recipes: [...project.recipes, recipe] }))
    set({ activeRecipeId: recipe.id, view: 'recipes', previewTab: 'recipe' })
    return recipe.id
  },

  duplicateRecipe: (id) => {
    const state = get()
    const index = state.project.recipes.findIndex((recipe) => recipe.id === id)
    if (index < 0) return null
    const copy = duplicateRecipeDraft(state.project.recipes[index], state.project.recipes)
    get().updateProject((project) => {
      const recipes = [...project.recipes]
      recipes.splice(index + 1, 0, copy)
      return { ...project, recipes }
    })
    set({ activeRecipeId: copy.id, view: 'recipes', previewTab: 'recipe' })
    get().toast('success', '已复制配方', '新配方已插入到列表中，可直接修改名称和内容。')
    return copy.id
  },

  deleteRecipe: (id) => {
    const state = get()
    const index = state.project.recipes.findIndex((recipe) => recipe.id === id)
    if (index < 0) return
    const remaining = state.project.recipes.filter((recipe) => recipe.id !== id)
    let active = state.activeRecipeId
    if (active === id || !remaining.some((recipe) => recipe.id === active)) {
      active = remaining[Math.min(index, remaining.length - 1)]?.id ?? null
    }
    set({ project: { ...state.project, recipes: remaining }, revision: state.revision + 1, activeRecipeId: active })
  },

  addFunction: () => {
    const state = get()
    const active = projectFunctions(state.project).find((fn) => fn.id === state.activeFunctionId)
    const namespace = active && state.project.namespaces.includes(active.namespace) ? active.namespace : state.project.namespaces[0]
    if (!namespace) {
      get().toast('error', '无法新建函数', '请先在“命名空间”页面添加一个命名空间。')
      return null
    }
    const fn = createBlankFunction(namespace, projectFunctions(state.project))
    get().updateProject((project) => ({ ...project, functions: [...projectFunctions(project), fn] }))
    set({ activeFunctionId: fn.id, view: 'functions', previewTab: 'meta' })
    get().toast('info', '已新建函数', '填写函数内容后，可勾选加载时执行或每刻执行。')
    return fn.id
  },

  duplicateFunction: (id) => {
    const state = get()
    const source = projectFunctions(state.project).find((fn) => fn.id === id)
    if (!source) return null
    const copy = duplicateFunctionDraft(source, projectFunctions(state.project))
    get().updateProject((project) => ({ ...project, functions: [...projectFunctions(project), copy] }))
    set({ activeFunctionId: copy.id, view: 'functions', previewTab: 'meta' })
    get().toast('success', '已复制函数', '新函数已加入列表，可直接修改名称和内容。')
    return copy.id
  },

  updateFunction: (id, patch) => {
    get().updateProject((project) => {
      let changed = false
      const functions = projectFunctions(project).map((fn) => {
        if (fn.id !== id) return fn
        const next = { ...fn, ...patch }
        const keys = Object.keys(patch) as Array<keyof FunctionDraft>
        changed = keys.some((key) => fn[key] !== next[key])
        return changed ? next : fn
      })
      return changed ? { ...project, functions } : project
    })
  },

  deleteFunction: (id) => {
    const state = get()
    const functions = projectFunctions(state.project)
    const index = functions.findIndex((fn) => fn.id === id)
    if (index < 0) return
    const remaining = functions.filter((fn) => fn.id !== id)
    let active = state.activeFunctionId
    if (active === id || !remaining.some((fn) => fn.id === active)) {
      active = remaining[Math.min(index, remaining.length - 1)]?.id ?? null
    }
    set({ project: { ...state.project, functions: remaining }, revision: state.revision + 1, activeFunctionId: active })
  },

  selectLab: (id) => {
    if (id !== null && !get().project.lab?.some(item => item.id === id)) return
    set({ view: 'lab', activeLabId: id, previewTab: 'recipe' })
  },

  addLab: (kind) => {
    const { project, revision, toast } = get()
    const template = templateFor(kind)
    const profile = getVersion(project.version)
    if (!template || !profile || !template.supports(profile)) return toast('error', '此模板不支持当前版本')
    if (!project.namespaces.length) return toast('error', '请先添加命名空间')
    if ((project.lab?.length ?? 0) >= LAB_LIMIT) return toast('error', '已达到数据模板数量上限')
    const draft = createLabDraft(template, project)
    set({ project: { ...project, lab: [...project.lab ?? [], draft] }, revision: revision + 1, activeLabId: draft.id, view: 'lab', previewTab: 'recipe' })
  },

  updateLab: (id, patch) => get().updateProject(project => {
    if (!project.lab?.some(item => item.id === id)) return project
    return { ...project, lab: project.lab.map(item => item.id === id ? { ...item, ...patch } : item) }
  }),

  deleteLab: (id) => {
    const { project, activeLabId, revision } = get()
    const index = project.lab?.findIndex(item => item.id === id) ?? -1
    if (index < 0) return
    const lab = project.lab!.filter(item => item.id !== id)
    set({ project: { ...project, lab: lab.length ? lab : undefined }, revision: revision + 1,
      activeLabId: id === activeLabId ? lab[Math.min(index, lab.length - 1)]?.id ?? null : activeLabId })
  },

  addNamespace: (raw) => {
    const value = raw.trim()
    const error = validateNamespace(value)
    if (error) return { ok: false, error }
    const project = get().project
    if (project.namespaces.includes(value)) return { ok: false, error: `命名空间“${value}”已经存在，无需重复添加。` }
    get().updateProject((current) => ({ ...current, namespaces: [...current.namespaces, value] }))
    return { ok: true }
  },

  renameNamespace: (oldName, raw) => {
    const value = raw.trim()
    const error = validateNamespace(value)
    if (error) return { ok: false, error }
    if (value === oldName) return { ok: true }
    const project = get().project
    if (!project.namespaces.includes(oldName)) return { ok: false, error: `找不到命名空间“${oldName}”。` }
    if (project.namespaces.includes(value)) return { ok: false, error: `命名空间“${value}”已经存在，请换一个名称。` }
    get().updateProject((current) => ({
      ...current,
      namespaces: current.namespaces.map((namespace) => (namespace === oldName ? value : namespace)),
      functions: current.functions?.map(fn => fn.namespace === oldName ? { ...fn, namespace: value } : fn),
      lab: current.lab?.map(item => {
        const values = { ...item.values }
        for (const field of templateFor(item.kind)?.fields ?? []) {
          // 下拉项是模板指定的固定 ID，不随项目命名空间改名。
          if (!field.reference || field.options) continue
          const raw = values[field.key]
          const prefix = raw.startsWith('#') ? '#' : ''
          if (raw.startsWith(prefix + oldName + ':')) {
            const renamed = prefix + value + raw.slice(prefix.length + oldName.length)
            // 未填完的无效草稿也必须能按原字段长度上限保存、重开。
            if (renamed.length <= 256) values[field.key] = renamed
          }
        }
        return { ...item, values, namespace: item.namespace === oldName ? value : item.namespace }
      }),
      recipes: current.recipes.map((recipe) => recipe.namespace === oldName
        ? { ...recipe, namespace: value, sourcePath: recipe.sourcePath ? recipePathForVersion({ namespace: value, name: recipe.name }, current.version) : recipe.sourcePath }
        : recipe)
    }))
    return { ok: true }
  },

  deleteNamespace: (name) => {
    const project = get().project
    if (!project.namespaces.includes(name)) return { ok: false, error: `找不到命名空间“${name}”。` }
    if (project.namespaces.length <= 1) return { ok: false, error: '至少需要保留一个命名空间。' }
    if (project.lab?.some(item => item.namespace === name) || project.functions?.some(fn => fn.namespace === name)) {
      return { ok: false, error: '此命名空间下还有函数或数据模板，请先移动或删除。' }
    }
    const used = project.recipes.filter((recipe) => recipe.namespace === name).length
    if (used > 0) return { ok: false, error: `命名空间“${name}”下还有 ${used} 个配方。请先删除这些配方，或在“配方工作台”中把它们改到其他命名空间。` }
    get().updateProject((current) => ({ ...current, namespaces: current.namespaces.filter((namespace) => namespace !== name) }))
    return { ok: true }
  },

  markSaved: (path, revisionAtSave, savedAt) => {
    const state = get()
    const current = { ...snapshotInstance(state), projectPath: path, savedRevision: revisionAtSave, lastSavedAt: savedAt }
    set({
      projectPath: path,
      savedRevision: revisionAtSave,
      lastSavedAt: savedAt,
      instances: state.instances.map((instance) => (instance.id === state.activeInstanceId ? current : instance))
    })
  },

  toast: (kind, title, message) => {
    const id = toastId()
    set((state) => ({ toasts: [...state.toasts.slice(-2), { id, kind, title, message }] }))
    setTimeout(() => get().dismissToast(id), kind === 'error' ? 8500 : 5200)
  },

  dismissToast: (id) => set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }))
}))

export function isDirty(state: Pick<StudioState, 'revision' | 'savedRevision'>): boolean {
  return state.revision !== state.savedRevision
}
