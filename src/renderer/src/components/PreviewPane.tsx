import { AlertCircle, Braces, Check, FileArchive, FileCode2, FileJson2, FolderOutput, Info, Lightbulb, ShieldAlert } from 'lucide-react'
import { useMemo, useState } from 'react'
import { preservedFilePaths, projectFunctions } from '../../../shared/domain/project'
import { compileRecipe, recipePathForVersion } from '../../../shared/domain/recipe'
import { validateNamespace } from '../../../shared/domain/paths'
import type { Project, ProjectValidation, RecipeDraft } from '../../../shared/domain/types'
import { buildPackMetaRecord } from '../../../shared/minecraft/packmeta'
import { getVersion } from '../../../shared/minecraft/versions'
import JsonCode from './JsonCode'
import CopyJsonButton from './CopyJsonButton'
import LucianTabs from './LucianTabs'
import { useStudio, type PreviewTab } from '../store'

interface PreviewPaneProps {
  project: Project
  activeRecipe: RecipeDraft | null
  labOpen?: boolean
  validation: ProjectValidation
  tab: PreviewTab
  onTab: (tab: PreviewTab) => void
  onExport: (mode?: 'folder' | 'zip') => void
}

export default function PreviewPane({ project, activeRecipe, labOpen = false, validation, tab, onTab, onExport }: PreviewPaneProps) {
  const compile = useMemo(() => (activeRecipe ? compileRecipe(activeRecipe, project.version) : null), [activeRecipe, project.version])
  const profile = getVersion(project.version)
  const metaRecord = profile ? buildPackMetaRecord(project.version, project.description) : null
  const metaErrorMessages = validation.errors.filter((issue) => !issue.recipeId && (issue.path === 'version' || issue.path === 'description')).map((issue) => issue.message)

  const labId = useStudio(s => s.activeLabId)
  const lab = labOpen ? validation.lab.find(d => d.id === labId) : undefined
  const [selection, setSelection] = useState({ id: '', index: 0 })
  const fileIndex = lab && selection.id === lab.id && selection.index < lab.files.length ? selection.index : 0
  const file = lab?.files[fileIndex]
  const isOutput = tab === 'recipe'
  const waiting = isOutput && !(labOpen ? lab : activeRecipe)
  const issues = labOpen ? lab?.issues : compile?.issues
  const currentWarnings = isOutput ? issues?.filter(i => i.severity === 'warning').map(i => i.message) ?? [] : []
  const currentErrors = isOutput ? issues?.filter(i => i.severity === 'error').map(i => i.message) ?? [] : metaErrorMessages
  const payload = !isOutput ? metaRecord : labOpen ? file?.json : compile?.json
  const codeText = payload && !currentErrors.length ? JSON.stringify(payload, null, 2) + '\n' : ''
  const hasCode = Boolean(codeText)
  const validPathParts = activeRecipe && !validateNamespace(activeRecipe.namespace) && activeRecipe.name && !activeRecipe.name.startsWith('/') && !activeRecipe.name.endsWith('/')
  const outputPath = !isOutput ? 'pack.mcmeta' : labOpen ? file?.path ?? '等待模板生成'
    : activeRecipe && validPathParts ? recipePathForVersion(activeRecipe, project.version) : '修正错误后生成保存路径'
  const exportBlocked = validation.errors.length > 0
  const functions = projectFunctions(project)
  const tagFiles = new Set(functions.flatMap((fn) => [fn.load ? 'load' : '', fn.tick ? 'tick' : ''].filter(Boolean))).size
  const expectedFiles = 1 + project.recipes.length + functions.length + tagFiles + preservedFilePaths(project).length + validation.lab.reduce((n, item) => n + item.files.length, 0)

  return (
    <aside id="output-preview" className="preview-pane" aria-label="实时输出预览">
      <div className="preview-head">
        <h2><Braces size={18} />实时 JSON 预览</h2>
        <span className={`preview-state ${hasCode ? 'valid' : waiting ? 'empty' : 'invalid'}`}>
          <i />{hasCode ? '已同步' : waiting ? labOpen ? '等待模板' : '等待配方' : '待修正'}
        </span>
      </div>

      <div className="preview-tab-row">
        <LucianTabs
          ariaLabel="预览文件"
          value={tab}
          onChange={(id) => onTab(id as PreviewTab)}
          items={[
            { id: 'recipe', label: <><FileJson2 size={15} />{labOpen ? '模板 JSON' : '配方 JSON'}</> },
            { id: 'meta', label: <><FileCode2 size={15} />pack.mcmeta</> }
          ]}
        />
        <CopyJsonButton key={tab} value={codeText} />
      </div>

      {isOutput && lab && lab.files.length > 1 && (
        <select className="lab-file-select" aria-label="选择模板输出文件" value={fileIndex} onChange={e => setSelection({ id: lab.id, index: Number(e.target.value) })}>
          {lab.files.map((entry, index) => <option key={index} value={index}>{entry.path.split('/').slice(2).join('/')}</option>)}
        </select>
      )}
      <div className="preview-code-area">
        {waiting ? (
          <div className="preview-error-state preview-waiting">
            <FileJson2 size={32} /><strong>{labOpen ? '选择数据模板' : '等待第一个配方'}</strong>
            <span className="preview-error-sub">{labOpen ? '新建或选中一个模板，查看写入数据包的文件。' : '选择材料和产物后，这里将显示生成的 JSON。'}</span>
            <button type="button" onClick={() => onTab('meta')}>查看 pack.mcmeta</button>
          </div>
        ) : hasCode ? (
          <JsonCode value={codeText} ariaLabel={isOutput ? labOpen ? '当前模板的 JSON 预览' : '当前配方的 JSON 预览' : 'pack.mcmeta 的 JSON 预览'} />
        ) : (
          <div className="preview-error-state" role="status">
            <span className="preview-error-icon"><ShieldAlert size={26} /></span>
            <strong>{isOutput ? `还有 ${currentErrors.length} 项问题需要修正` : 'pack.mcmeta 暂时无法生成'}</strong>
            <span className="preview-error-sub">{'程序不会输出半成品 JSON。修正下面的问题后，预览会立即恢复：'}</span>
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
          <span><Braces size={14} />{project.recipes.length} 个合成配方 · {functions.length} 个函数{project.lab?.length ? ` · ${project.lab.length} 组模板` : ''}</span>
          <span><FileArchive size={14} />预计 {expectedFiles} 个文件</span>
          <span className={exportBlocked ? 'blocked' : 'ready'}>{exportBlocked ? <AlertCircle size={14} /> : <Check size={14} />}{exportBlocked ? `${validation.errors.length} 个问题待修正` : '可导出'}</span>
        </div>
      </div>

      <div className="preview-actions">
        <button type="button" className="btn btn-dark" onClick={() => onExport('folder')} disabled={exportBlocked} title={exportBlocked ? '先修正左侧标红的问题，再导出数据包' : '导出为包含 pack.mcmeta 的文件夹'}>
          <FolderOutput size={17} /><span><strong>导出文件夹</strong><small>适合本地调试</small></span>
        </button>
        <button type="button" className="btn btn-accent" onClick={() => onExport('zip')} disabled={exportBlocked} title={exportBlocked ? '先修正左侧标红的问题，再导出数据包' : '导出为可直接分发的 ZIP 压缩包'}>
          <FileArchive size={17} /><span><strong>导出 ZIP</strong><small>适合分享与分发</small></span>
        </button>
      </div>

      <div className="preview-footnote"><Info size={13} /><span>导出前将按目标版本再次校验，失败时不会写入文件。</span></div>
    </aside>
  )
}
