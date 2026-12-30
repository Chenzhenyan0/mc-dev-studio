import { AlertCircle, Braces, Check, Clipboard, FileArchive, FileCode2, FileJson2, FolderOutput, Info, Lightbulb, ShieldAlert } from 'lucide-react'
import { useMemo } from 'react'
import { preservedFilePaths, projectFunctions } from '../../../shared/domain/project'
import { compileRecipe, slotPosition } from '../../../shared/domain/recipe'
import { validateNamespace } from '../../../shared/domain/paths'
import { recipePathForVersion } from '../../../shared/domain/recipe'
import type { Project, ProjectValidation, RecipeDraft } from '../../../shared/domain/types'
import { buildPackMetaRecord } from '../../../shared/minecraft/packmeta'
import { getVersion } from '../../../shared/minecraft/versions'
import JsonCode from './JsonCode'
import LucianTabs from './LucianTabs'
import { useStudio, type PreviewTab } from '../store'

interface PreviewPaneProps {
  project: Project
  activeRecipe: RecipeDraft | null
  validation: ProjectValidation
  tab: PreviewTab
  onTab: (tab: PreviewTab) => void
  onExport: (mode?: 'folder' | 'zip') => void
}

export default function PreviewPane({ project, activeRecipe, validation, tab, onTab, onExport }: PreviewPaneProps) {
  const toast = useStudio((state) => state.toast)
  const compile = useMemo(() => (activeRecipe ? compileRecipe(activeRecipe, project.version) : null), [activeRecipe, project.version])
  const profile = getVersion(project.version)
  const metaRecord = profile ? buildPackMetaRecord(project.version, project.description) : null
  const metaErrorMessages = validation.errors.filter((issue) => !issue.recipeId && (issue.path === 'version' || issue.path === 'description')).map((issue) => issue.message)

  const recipeTabErrors = compile?.errors.map((issue) => issue.message) ?? []
  const recipeTabWarnings = compile?.warnings.map((issue) => issue.message) ?? []
  const isRecipeTab = tab === 'recipe'
  const codeText = isRecipeTab
    ? compile?.json ? JSON.stringify(compile.json, null, 2) + '\n' : ''
    : metaRecord && metaErrorMessages.length === 0 ? JSON.stringify(metaRecord, null, 2) + '\n' : ''
  const hasCode = Boolean(codeText)
  const currentWarnings = isRecipeTab ? recipeTabWarnings : []
  const currentErrors = isRecipeTab
    ? activeRecipe ? recipeTabErrors : ['还没有配方，先在左侧点击“新建配方”开始搭建。']
    : metaErrorMessages
  const validPathParts = activeRecipe && !validateNamespace(activeRecipe.namespace) && activeRecipe.name && !activeRecipe.name.startsWith('/') && !activeRecipe.name.endsWith('/')
  const outputPath = isRecipeTab
    ? activeRecipe && validPathParts ? recipePathForVersion(activeRecipe, project.version) : '修正错误后生成保存路径'
    : 'pack.mcmeta'
  const exportBlocked = validation.errors.length > 0
  const functions = projectFunctions(project)
  const tagFiles = new Set(functions.flatMap((fn) => [fn.load ? 'load' : '', fn.tick ? 'tick' : ''].filter(Boolean))).size
  const expectedFiles = 1 + project.recipes.length + functions.length + tagFiles + preservedFilePaths(project).length

  async function copyCode() {
    if (!codeText) return
    try {
      await navigator.clipboard.writeText(codeText)
      toast('success', isRecipeTab ? '已复制配方 JSON' : '已复制 pack.mcmeta', '可以粘贴到编辑器或文档中查看。')
    } catch {
      try {
        const area = document.createElement('textarea')
        area.value = codeText
        area.style.position = 'fixed'
        area.style.opacity = '0'
        document.body.appendChild(area)
        area.select()
        const ok = document.execCommand('copy')
        document.body.removeChild(area)
        if (!ok) throw new Error('copy failed')
        toast('success', '已复制到剪贴板')
      } catch {
        toast('error', '复制失败', '可以手动在预览区选中文本后按 Ctrl+C。')
      }
    }
  }

  return (
    <aside className="preview-pane" aria-label="实时输出预览">
      <div className="preview-head">
        <div>
          <span className="preview-kicker">LIVE OUTPUT</span>
          <h2>实时 JSON 预览</h2>
        </div>
        <span className={`preview-state ${hasCode ? 'valid' : 'invalid'}`}>
          <i />{hasCode ? '已同步' : '待修正'}
        </span>
      </div>

      <div className="preview-tab-row">
        <LucianTabs
          ariaLabel="预览文件"
          value={tab}
          onChange={(id) => onTab(id as PreviewTab)}
          items={[
            { id: 'recipe', label: <><FileJson2 size={15} />配方 JSON</> },
            { id: 'meta', label: <><FileCode2 size={15} />pack.mcmeta</> }
          ]}
        />
        <button type="button" className="preview-copy-btn" onClick={copyCode} disabled={!hasCode} title="复制当前 JSON" aria-label="复制当前 JSON">
          <Clipboard size={14} /><span>复制</span>
        </button>
      </div>

      <div className="preview-code-area">
        {hasCode ? (
          <JsonCode value={codeText} ariaLabel={isRecipeTab ? '当前配方的 JSON 预览' : 'pack.mcmeta 的 JSON 预览'} />
        ) : (
          <div className="preview-error-state" role="status">
            <span className="preview-error-icon"><ShieldAlert size={26} /></span>
            <strong>{isRecipeTab && !activeRecipe ? '还没有可预览的配方' : isRecipeTab ? `还有 ${currentErrors.length} 项问题需要修正` : 'pack.mcmeta 暂时无法生成'}</strong>
            <span className="preview-error-sub">{isRecipeTab && !activeRecipe ? '在左侧新建一个配方，填写产物并放入材料后，这里会实时显示合法的 JSON。' : '程序不会输出半成品 JSON。修正下面的问题后，预览会立即恢复：'}</span>
            <ul className="preview-error-list">
              {currentErrors.slice(0, 7).map((message, index) => <li key={`${message}-${index}`}>{message}</li>)}
              {currentErrors.length > 7 && <li>另有 {currentErrors.length - 7} 项问题，请查看左侧字段提示。</li>}
            </ul>
          </div>
        )}
      </div>

      {currentWarnings.length > 0 && hasCode && (
        <div className="preview-warnings">
          <div className="preview-warnings-title"><Lightbulb size={14} /><span>{currentWarnings.length} 条提醒（不影响导出）</span></div>
          {currentWarnings.slice(0, 3).map((message, index) => <p key={index}>{message}</p>)}
          {currentWarnings.length > 3 && <p>另有 {currentWarnings.length - 3} 条自定义物品提醒。</p>}
        </div>
      )}

      <div className="preview-meta">
        <div className="preview-path-row">
          <span>输出路径</span>
          <code title={outputPath}>{outputPath}</code>
        </div>
        <div className="preview-summary-row">
          <span><Braces size={14} />{project.recipes.length} 个配方 · {functions.length} 个函数</span>
          <span><FileArchive size={14} />预计 {expectedFiles} 个文件</span>
          <span className={exportBlocked ? 'blocked' : 'ready'}>{exportBlocked ? <AlertCircle size={14} /> : <Check size={14} />}{exportBlocked ? `${validation.errors.length} 个问题待修正` : '可导出'}</span>
        </div>
      </div>

      <div className="preview-actions">
        <button type="button" className="btn btn-dark" onClick={() => onExport('folder')} disabled={exportBlocked} title={exportBlocked ? '先修正左侧标红的问题，再导出数据包' : '导出为包含 pack.mcmeta 的文件夹'}>
          <FolderOutput size={17} /><span><strong>导出文件夹</strong><small>生成到所选父目录的新文件夹</small></span>
        </button>
        <button type="button" className="btn btn-accent" onClick={() => onExport('zip')} disabled={exportBlocked} title={exportBlocked ? '先修正左侧标红的问题，再导出数据包' : '导出为可直接分发的 ZIP 压缩包'}>
          <FileArchive size={17} /><span><strong>导出 ZIP</strong><small>单个压缩包，解压即标准数据包</small></span>
        </button>
      </div>

      <div className="preview-footnote"><Info size={13} /><span>JSON 使用 UTF-8 编码与两空格缩进；导出前还会在主进程按所选版本的 Schema 再校验一次，失败时不会写入文件。</span></div>
    </aside>
  )
}
