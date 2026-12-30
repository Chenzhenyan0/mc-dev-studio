import { useEffect, useMemo, useRef, useState } from 'react'
import { projectFunctions, validateProject } from '../../shared/domain/project'
import { recipeLabel, slugifyFileStem } from '../../shared/domain/paths'
import type { Project } from '../../shared/domain/types'
import { packMetaFormatText } from '../../shared/minecraft/packmeta'
import { validateResourcePack, buildResourcePackFiles } from '../../shared/modules/resourcepack'
import { validatePluginProject, buildPluginProjectFiles, createPluginProject } from '../../shared/modules/pluginproject'
import { validateModProject, buildModProjectFiles, createModProject, modLoaderLabel } from '../../shared/modules/modproject'
import type { VirtualFile } from '../../shared/modules/virtual'
import type { ModuleBundleKind } from '../../shared/ipc'
import TopBar from './components/TopBar'
import ModuleRail from './components/ModuleRail'
import Sidebar from './components/Sidebar'
import RecipeWorkspace from './components/RecipeWorkspace'
import FunctionsView from './components/FunctionsView'
import EmptyWorkspace from './components/EmptyWorkspace'
import NamespacesView from './components/NamespacesView'
import SettingsView from './components/SettingsView'
import ExtensionsView from './components/ExtensionsView'
import PreviewPane from './components/PreviewPane'
import ModulePreview from './components/ModulePreview'
import ResourcePackWorkspace from './components/ResourcePackWorkspace'
import PluginWorkspace from './components/PluginWorkspace'
import ModWorkspace from './components/ModWorkspace'
import AIAssistantWorkspace from './components/AIAssistantWorkspace'
import ModuleExportModal from './components/ModuleExportModal'
import AssetStatusNotice from './components/AssetStatus'
import ImportedBanner from './components/ImportedBanner'
import ExportModal from './components/ExportModal'
import ImportModal from './components/ImportModal'
import ConfirmDialog from './components/ConfirmDialog'
import ToastHost from './components/ToastHost'
import { useAssets } from './assetStore'
import { useStudio } from './store'

interface ConfirmState {
  title: string
  message: string
  confirmLabel: string
  danger?: boolean
  onConfirm: () => void | Promise<void>
}

interface ModuleOutput {
  kind: ModuleBundleKind
  kindLabel: string
  payload: unknown
  issues: Array<{ severity: 'error' | 'warning'; message: string }>
  files: VirtualFile[]
  suggestedFolderName: string
  suggestedFileName: string
}

function buildSafely(builder: () => VirtualFile[], errors: string[]): { files: VirtualFile[]; error?: string } {
  if (errors.length > 0) return { files: [] }
  try {
    return { files: builder() }
  } catch (error) {
    return { files: [], error: error instanceof Error ? error.message : '生成工程文件时发生未知错误。' }
  }
}

export default function App() {
  const module = useStudio((state) => state.module)
  const project = useStudio((state) => state.project)
  const resourceProject = useStudio((state) => state.resourceProject)
  const pluginProject = useStudio((state) => state.pluginProject)
  const modProject = useStudio((state) => state.modProject)
  const activeRecipeId = useStudio((state) => state.activeRecipeId)
  const view = useStudio((state) => state.view)
  const previewTab = useStudio((state) => state.previewTab)
  const projectPath = useStudio((state) => state.projectPath)
  const revision = useStudio((state) => state.revision)
  const savedRevision = useStudio((state) => state.savedRevision)
  const lastSavedAt = useStudio((state) => state.lastSavedAt)
  const setView = useStudio((state) => state.setView)
  const setPreviewTab = useStudio((state) => state.setPreviewTab)
  const addRecipe = useStudio((state) => state.addRecipe)
  const deleteRecipe = useStudio((state) => state.deleteRecipe)
  const updateRecipe = useStudio((state) => state.updateRecipe)
  const setSlot = useStudio((state) => state.setSlot)
  const startNewProject = useStudio((state) => state.startNewProject)
  const replaceProject = useStudio((state) => state.replaceProject)
  const markSaved = useStudio((state) => state.markSaved)
  const toast = useStudio((state) => state.toast)
  const loadAssets = useAssets((state) => state.load)

  const [importOpen, setImportOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [exportMode, setExportMode] = useState<'folder' | 'zip'>('zip')
  const [moduleExportOpen, setModuleExportOpen] = useState(false)
  const [moduleExportMode, setModuleExportMode] = useState<'folder' | 'zip'>('zip')
  const [confirm, setConfirm] = useState<ConfirmState | null>(null)
  const [confirmBusy, setConfirmBusy] = useState(false)
  const [saving, setSaving] = useState(false)

  const validation = useMemo(() => validateProject(project), [project])
  const activeRecipe = useMemo(() => project.recipes.find((recipe) => recipe.id === activeRecipeId) ?? null, [project.recipes, activeRecipeId])
  const resourceIssues = useMemo(() => validateResourcePack(resourceProject), [resourceProject])
  const pluginIssues = useMemo(() => validatePluginProject(pluginProject), [pluginProject])
  const modIssues = useMemo(() => validateModProject(modProject), [modProject])
  const activeVersion = module === 'datapack'
    ? project.version
    : module === 'resourcepack'
      ? resourceProject.version
      : module === 'plugin'
        ? pluginProject.minecraftVersion
        : module === 'mod'
          ? modProject.minecraftVersion
          : project.version

  useEffect(() => {
    if (module === 'datapack' || module === 'resourcepack') void loadAssets(activeVersion)
  }, [activeVersion, loadAssets, module])

  useEffect(() => {
    setModuleExportOpen(false)
  }, [module])

  const moduleOutput = useMemo<ModuleOutput | null>(() => {
    if (module === 'datapack' || module === 'assistant') return null
    if (module === 'resourcepack') {
      const issues = [...resourceIssues]
      const errors = issues.filter((issue) => issue.severity === 'error').map((issue) => issue.message)
      const built = buildSafely(() => buildResourcePackFiles(resourceProject), errors)
      if (built.error) issues.push({ severity: 'error', path: 'build', message: built.error })
      return {
        kind: 'resourcepack',
        kindLabel: '资源包',
        payload: resourceProject,
        issues,
        files: built.files,
        suggestedFolderName: resourceProject.name,
        suggestedFileName: `${slugifyFileStem(resourceProject.name, 'my-resourcepack')}-resourcepack-${resourceProject.version}.zip`
      }
    }
    if (module === 'plugin') {
      const issues = [...pluginIssues]
      const errors = issues.filter((issue) => issue.severity === 'error').map((issue) => issue.message)
      const built = buildSafely(() => buildPluginProjectFiles(pluginProject), errors)
      if (built.error) issues.push({ severity: 'error', path: 'build', message: built.error })
      return {
        kind: 'plugin',
        kindLabel: '服务端插件',
        payload: pluginProject,
        issues,
        files: built.files,
        suggestedFolderName: pluginProject.pluginName,
        suggestedFileName: `${slugifyFileStem(pluginProject.pluginName, 'my-plugin')}-${pluginProject.platform}-${pluginProject.version}.zip`
      }
    }
    const issues = [...modIssues]
    const errors = issues.filter((issue) => issue.severity === 'error').map((issue) => issue.message)
    const built = buildSafely(() => buildModProjectFiles(modProject), errors)
    if (built.error) issues.push({ severity: 'error', path: 'build', message: built.error })
    return {
      kind: 'mod',
      kindLabel: '模组工程',
      payload: modProject,
      issues,
      files: built.files,
      suggestedFolderName: modProject.modId,
      suggestedFileName: `${slugifyFileStem(modProject.modId, 'my-mod')}-${modProject.loader}-${modProject.version}.zip`
    }
  }, [module, resourceProject, resourceIssues, pluginProject, pluginIssues, modProject, modIssues])

  const moduleErrors = moduleOutput?.issues.filter((issue) => issue.severity === 'error').map((issue) => issue.message) ?? []
  const moduleWarnings = moduleOutput?.issues.filter((issue) => issue.severity === 'warning').map((issue) => issue.message) ?? []

  const globalErrorsByPath = useMemo(() => {
    const map: Record<string, string[]> = {}
    for (const issue of validation.errors) {
      if (issue.recipeId) continue
      if (!map[issue.path]) map[issue.path] = []
      map[issue.path].push(issue.message)
    }
    return map
  }, [validation])

  const dirty = revision !== savedRevision
  const projectName = module === 'datapack' ? project.name : module === 'resourcepack' ? resourceProject.name : module === 'plugin' ? pluginProject.pluginName : module === 'mod' ? modProject.name : 'AI 开发助手'
  const exportLabel = module === 'datapack' ? '导出数据包' : module === 'resourcepack' ? '导出资源包' : module === 'plugin' ? '导出插件' : '导出模组'
  const statusLabel = module === 'datapack'
    ? dirty ? '未保存' : lastSavedAt ? '已保存' : '示例项目'
    : module === 'resourcepack' ? '资源包工程' : module === 'plugin' ? '服务端插件' : module === 'mod' ? modLoaderLabel(modProject.loader) : 'OpenAI 兼容'
  const statusKind = module === 'datapack' ? (dirty ? 'dirty' : lastSavedAt ? 'saved' : 'neutral') : 'neutral'

  async function saveProject() {
    if (saving || module !== 'datapack') return
    const snapshot = useStudio.getState()
    const revisionAtSave = snapshot.revision
    setSaving(true)
    try {
      const result = await window.studio.saveProject({
        project: snapshot.project,
        filePath: snapshot.projectPath,
        suggestedName: snapshot.project.name
      })
      if (result.ok) {
        markSaved(result.path, revisionAtSave, result.savedAt)
        toast('success', '项目已保存', result.path)
      } else if (!result.canceled) {
        toast('error', '保存失败', result.error ?? '无法写入项目文件，请更换保存位置后重试。')
      }
    } catch (error) {
      toast('error', '保存失败', error instanceof Error ? error.message : '发生未知错误。')
    } finally {
      setSaving(false)
    }
  }

  async function openProjectNow() {
    try {
      const result = await window.studio.openProject()
      if (result.ok) {
        replaceProject(result.project, { saved: true, path: result.path, savedAt: new Date().toISOString() })
        toast('success', `已打开项目「${result.project.name}」`, result.path)
      } else if (!result.canceled) {
        toast('error', '无法打开项目', result.error ?? '项目文件无法读取。')
      }
    } catch (error) {
      toast('error', '无法打开项目', error instanceof Error ? error.message : '发生未知错误。')
    }
  }

  function requestOpenProject() {
    if (module !== 'datapack') return
    if (dirty) {
      setConfirm({
        title: '替换当前未保存的项目？',
        message: '当前项目有尚未保存到项目文件的修改。打开另一个项目会丢弃这些修改；想保留它们，请先取消并点击“保存”。',
        confirmLabel: '放弃修改并打开项目',
        danger: true,
        onConfirm: openProjectNow
      })
    } else void openProjectNow()
  }

  function requestNewProject() {
    if (module !== 'datapack') return
    const create = () => {
      startNewProject()
      toast('info', '已创建空白项目', '左侧点击“新建第一个配方”，或从右侧预览先查看 pack.mcmeta。')
    }
    if (dirty) {
      setConfirm({
        title: '新建空白项目？',
        message: '当前项目有尚未保存到项目文件的修改。新建会丢弃这些修改；想保留它们，请先取消并点击“保存”。',
        confirmLabel: '放弃修改并新建',
        danger: true,
        onConfirm: create
      })
    } else create()
  }

  function useImportedProject(imported: Project) {
    replaceProject(imported, { saved: false, path: null })
    const info = imported.imported
    const skipped = info?.skipped.length ?? 0
    toast('success', `已导入「${info?.sourceName ?? imported.name}」`, `读取到包格式 ${info ? packMetaFormatText(info.meta) : '未知'}，载入 Java ${imported.version}：${imported.recipes.length} 个配方、${projectFunctions(imported).length} 个函数可编辑${skipped > 0 ? `，${skipped} 个条目原样保留` : ''}。`)
  }

  async function handleImportChoice(kind: 'folder' | 'zip'): Promise<{ ok: boolean; error?: string; canceled?: boolean }> {
    try {
      const result = await window.studio.importDataPack(kind)
      if (!result.ok) return { ok: false, error: result.error, canceled: result.canceled }
      if (dirty) {
        setImportOpen(false)
        setConfirm({
          title: '放弃当前修改并导入？',
          message: `已成功读取「${result.project.imported?.sourceName ?? result.project.name}」的 pack.mcmeta，可以载入工作台。但当前项目有尚未保存的修改，继续会丢弃它们；想保留当前项目请先取消并保存。`,
          confirmLabel: '放弃修改并导入',
          danger: true,
          onConfirm: () => useImportedProject(result.project)
        })
      } else {
        setImportOpen(false)
        useImportedProject(result.project)
      }
      return { ok: true }
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : '导入时发生未知错误，请重试。' }
    }
  }

  function requestDeleteRecipe() {
    if (!activeRecipe) return
    const id = activeRecipe.id
    const label = recipeLabel(activeRecipe)
    setConfirm({
      title: '从这个项目中删除配方？',
      message: `将移除配方“${label}”。这不会删除磁盘上的任何文件；如果项目来自导入的数据包，导出时也不会再写入这个配方。此操作不能自动撤销。`,
      confirmLabel: '删除配方',
      danger: true,
      onConfirm: () => {
        deleteRecipe(id)
        toast('success', '已删除配方', label)
      }
    })
  }

  async function handleConfirm() {
    if (!confirm || confirmBusy) return
    setConfirmBusy(true)
    try {
      await confirm.onConfirm()
    } catch (error) {
      toast('error', '操作未完成', error instanceof Error ? error.message : '发生未知错误。')
    } finally {
      setConfirmBusy(false)
      setConfirm(null)
    }
  }

  function openDataPackExport(mode?: 'folder' | 'zip') {
    setExportMode(mode ?? 'zip')
    setExportOpen(true)
  }

  function openModuleExport(mode: 'folder' | 'zip' = 'zip') {
    setModuleExportMode(mode)
    setModuleExportOpen(true)
  }

  function triggerExport(mode?: 'folder' | 'zip') {
    if (module === 'assistant') return
    if (module === 'datapack') openDataPackExport(mode)
    else openModuleExport(mode ?? 'zip')
  }

  function resetPluginProject() {
    useStudio.setState({ pluginProject: createPluginProject(pluginProject.minecraftVersion) })
    toast('info', '已重置插件工程示例', '所有表单字段恢复为默认值，不会影响其他模块。')
  }

  function resetModProject() {
    useStudio.setState({ modProject: createModProject(modProject.loader, modProject.minecraftVersion) })
    toast('info', '已重置模组工程示例', '所有表单字段恢复为默认值，不会影响其他模块。')
  }

  const shortcuts = useRef({ saveProject, requestOpenProject, requestNewProject, triggerExport, module })
  shortcuts.current = { saveProject, requestOpenProject, requestNewProject, triggerExport, module }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return
      if (document.querySelector('.modal-backdrop')) return
      const key = event.key.toLowerCase()
      if (key === 's' && shortcuts.current.module === 'datapack') {
        event.preventDefault()
        void shortcuts.current.saveProject()
      } else if (key === 'o' && shortcuts.current.module === 'datapack') {
        event.preventDefault()
        shortcuts.current.requestOpenProject()
      } else if (key === 'e') {
        event.preventDefault()
        shortcuts.current.triggerExport('zip')
      } else if (key === 'n' && shortcuts.current.module === 'datapack') {
        event.preventDefault()
        shortcuts.current.requestNewProject()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className="app-shell">
      <TopBar
        module={module}
        projectName={projectName}
        statusLabel={statusLabel}
        statusKind={statusKind}
        exportLabel={exportLabel}
        showDataPackActions={module === 'datapack'}
        showExport={module !== 'assistant'}
        onNew={requestNewProject}
        onOpen={requestOpenProject}
        onImport={() => setImportOpen(true)}
        onSave={() => void saveProject()}
        onExport={() => triggerExport('zip')}
      />
      <div className={`body-grid ${module === 'assistant' ? 'assistant-only' : module === 'datapack' ? 'with-subnav' : 'module-only'}`}>
        <ModuleRail activeVersion={activeVersion} />
        {module === 'datapack' && <Sidebar validation={validation} />}
        <main className="main-column">
          {(module === 'datapack' || module === 'resourcepack') && <AssetStatusNotice version={activeVersion} />}
          {project.imported && module === 'datapack' && <ImportedBanner project={project} />}
          {module === 'datapack' && view === 'recipes' && (
            activeRecipe ? (
              <RecipeWorkspace
                key={activeRecipe.id}
                recipe={activeRecipe}
                version={project.version}
                namespaces={project.namespaces}
                issues={validation.recipeIssues[activeRecipe.id] ?? []}
                onUpdate={(patch) => updateRecipe(activeRecipe.id, patch)}
                onSlot={(index, value) => setSlot(activeRecipe.id, index, value)}
                onDuplicate={() => useStudio.getState().duplicateRecipe(activeRecipe.id)}
                onDelete={requestDeleteRecipe}
                onManageNamespaces={() => setView('namespaces')}
              />
            ) : (
              <EmptyWorkspace imported={Boolean(project.imported)} onAdd={(kind) => addRecipe(kind)} onImport={() => setImportOpen(true)} />
            )
          )}
          {module === 'datapack' && view === 'namespaces' && <NamespacesView />}
          {module === 'datapack' && view === 'functions' && <FunctionsView validation={validation} />}
          {module === 'datapack' && view === 'settings' && <SettingsView errorsByPath={globalErrorsByPath} />}
          {module === 'datapack' && view === 'extensions' && <ExtensionsView />}
          {module === 'resourcepack' && <ResourcePackWorkspace project={resourceProject} issues={resourceIssues} onExport={(mode) => openModuleExport(mode)} />}
          {module === 'plugin' && <PluginWorkspace project={pluginProject} issues={pluginIssues} onExport={(mode) => openModuleExport(mode)} onReset={resetPluginProject} />}
          {module === 'mod' && <ModWorkspace project={modProject} issues={modIssues} fileCount={moduleOutput?.files.length ?? 0} onExport={(mode) => openModuleExport(mode)} onReset={resetModProject} />}
          {module === 'assistant' && <AIAssistantWorkspace />}
        </main>
        {module === 'datapack' ? (
          <PreviewPane
            project={project}
            activeRecipe={activeRecipe}
            validation={validation}
            tab={previewTab}
            onTab={setPreviewTab}
            onExport={openDataPackExport}
          />
        ) : moduleOutput ? (
          <ModulePreview
            kindLabel={moduleOutput.kindLabel}
            files={moduleOutput.files}
            errors={moduleErrors}
            warnings={moduleWarnings}
            onExport={openModuleExport}
          />
        ) : null}
      </div>

      <ImportModal open={importOpen} onClose={() => setImportOpen(false)} onImport={handleImportChoice} />
      <ExportModal open={exportOpen} initialMode={exportMode} project={project} validation={validation} onClose={() => setExportOpen(false)} />
      {moduleOutput && (
        <ModuleExportModal
          open={moduleExportOpen}
          kind={moduleOutput.kind}
          kindLabel={moduleOutput.kindLabel}
          payload={moduleOutput.payload}
          suggestedFolderName={moduleOutput.suggestedFolderName}
          suggestedFileName={moduleOutput.suggestedFileName}
          errors={moduleErrors}
          warnings={moduleWarnings}
          initialMode={moduleExportMode}
          onClose={() => setModuleExportOpen(false)}
        />
      )}
      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.title ?? ''}
        message={confirm?.message ?? ''}
        confirmLabel={confirm?.confirmLabel ?? '确认'}
        danger={confirm?.danger}
        busy={confirmBusy}
        onConfirm={() => void handleConfirm()}
        onCancel={() => { if (!confirmBusy) setConfirm(null) }}
      />
      <ToastHost />
      <span className="sr-only" aria-live="polite">{projectPath ? `当前项目路径 ${projectPath}` : ''}{saving ? '正在保存项目' : ''}</span>
    </div>
  )
}
