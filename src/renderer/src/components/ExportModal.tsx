import { AlertCircle, CheckCircle2, FileArchive, FolderOutput, Lightbulb, LoaderCircle } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { validateProjectName, slugifyFileStem, recipeLabel } from '../../../shared/domain/paths'
import type { Project, ProjectValidation } from '../../../shared/domain/types'
import type { ExportSuccess } from '../../../shared/ipc'
import Modal, { ModalCloseButton } from './Modal'

interface ExportModalProps {
  open: boolean
  initialMode: 'folder' | 'zip'
  project: Project
  validation: ProjectValidation
  onClose: () => void
}

function recipeNameFor(project: Project, recipeId?: string): string {
  const recipe = project.recipes.find((item) => item.id === recipeId)
  return recipe ? recipeLabel(recipe) : ''
}

export default function ExportModal({ open, initialMode, project, validation, onClose }: ExportModalProps) {
  const [mode, setMode] = useState<'folder' | 'zip'>(initialMode)
  const [folderName, setFolderName] = useState(project.name)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<ExportSuccess | null>(null)

  useEffect(() => {
    if (open) {
      setMode(initialMode)
      setFolderName(project.name)
      setBusy(false)
      setError(null)
      setResult(null)
    }
    // Reset only when the modal is (re)opened or the requested initial mode changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialMode])

  const safeStem = useMemo(() => slugifyFileStem(project.name, 'my-datapack'), [project.name])
  const suggestedFileName = `${safeStem}-${project.version || '1.21.11'}.zip`
  const folderNameError = mode === 'folder' ? validateProjectName(folderName) : null
  const errors = validation.errors
  const warnings = useMemo(() => [...new Set(validation.warnings.map((issue) => issue.message))], [validation.warnings])
  const blocked = errors.length > 0

  async function submit() {
    if (busy || blocked || folderNameError) return
    setBusy(true)
    setError(null)
    try {
      const response = mode === 'folder'
        ? await window.studio.exportFolder({ project, folderName })
        : await window.studio.exportZip({ project, folderName, suggestedFileName })
      if (response.ok) {
        setResult(response)
      } else if (!response.canceled) {
        setError(response.error ?? '导出失败，请重试。')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '导出时发生未知错误，请重试。')
    } finally {
      setBusy(false)
    }
  }

  function close() {
    if (!busy) onClose()
  }

  if (result) {
    return (
      <Modal open={open} onClose={close} labelledBy="export-success-title" size="md">
        <div className="export-success">
          <span className="export-success-icon"><CheckCircle2 size={36} /></span>
          <span className="section-kicker">EXPORT COMPLETE</span>
          <h2 id="export-success-title">数据包已成功导出</h2>
          <p>标准数据包已写入磁盘，包含合法的 <code>pack.mcmeta</code> 与 UTF-8 JSON。</p>
          <div className="export-path-box"><span>导出位置</span><code>{result.path}</code></div>
          <div className="export-stats">
            <div><strong>{result.fileCount}</strong><span>个文件总计</span></div>
            <div><strong>{result.recipeCount}</strong><span>个生成的配方</span></div>
            <div><strong>{result.functionCount}</strong><span>个生成的函数</span></div>
            <div><strong>{result.preservedCount}</strong><span>个原样保留文件</span></div>
          </div>
          {result.warnings.length > 0 && (
            <div className="export-warning"><Lightbulb size={15} /><span>本次导出包含 {result.warnings.length} 条提醒（例如自定义物品 ID）。请进入游戏确认对应物品确实存在。</span></div>
          )}
          <div className="export-success-actions">
            <button type="button" className="btn btn-primary" onClick={() => void window.studio.revealPath(result.path)}>在资源管理器中显示</button>
            <button type="button" className="btn btn-ghost" onClick={() => { setResult(null); setError(null) }}>再导出一份</button>
            <button type="button" className="btn btn-ghost" onClick={close}>继续编辑</button>
          </div>
        </div>
      </Modal>
    )
  }

  return (
    <Modal open={open} onClose={close} labelledBy="export-modal-title" size="lg" busy={busy}>
      <div className="modal-head">
        <div>
          <span className="section-kicker">EXPORT DATA PACK</span>
          <h2 id="export-modal-title">导出数据包</h2>
          <p>导出的是当前项目快照。校验不通过时不会写出任何文件；通过后将写入 <code>pack.mcmeta</code>、{project.recipes.length} 个合成配方、{project.functions?.length ?? 0} 个函数和 {project.lab?.length ?? 0} 组模板。</p>
        </div>
        <ModalCloseButton onClick={close} disabled={busy} />
      </div>

      {blocked ? (
        <div className="export-blockers" role="alert">
          <div className="export-blockers-head"><AlertCircle size={19} /><div><strong>还有 {errors.length} 个问题需要先修正</strong><span>为了让游戏能正确读取，请先在左侧修正以下标红的字段：</span></div></div>
          <ul>
            {errors.slice(0, 6).map((issue, index) => (
              <li key={`${issue.code}-${index}`}>{issue.recipeId && <b>{recipeNameFor(project, issue.recipeId)}</b>}{issue.message}</li>
            ))}
            {errors.length > 6 && <li>另有 {errors.length - 6} 个问题，请查看工作区中的字段提示。</li>}
          </ul>
        </div>
      ) : (
        <div className="export-ready" role="status"><CheckCircle2 size={17} /><span><strong>校验通过。</strong>已通过 Java {project.version} 对应的离线规则检查，外部资源引用及游戏行为需在游戏内确认。</span></div>
      )}

      {warnings.length > 0 && (
        <div className="export-warning"><Lightbulb size={16} /><div><strong>{warnings.length} 条提醒（不阻止导出）</strong><span>{warnings.slice(0, 2).join(' ')}{warnings.length > 2 ? ` 另有 ${warnings.length - 2} 条。` : ''}</span></div></div>
      )}

      <div className="export-mode-label">选择导出方式</div>
      <div className="export-modes" role="radiogroup" aria-label="导出方式">
        <button type="button" role="radio" aria-checked={mode === 'folder'} className={`export-mode ${mode === 'folder' ? 'selected' : ''}`} onClick={() => { setMode('folder'); setError(null) }} disabled={busy || blocked}>
          <span className="export-mode-icon folder"><FolderOutput size={24} /></span>
          <span className="export-mode-text"><strong>数据包文件夹</strong><span>在你选择的父文件夹里新建一个数据包目录，适合直接放入存档的 <code>datapacks/</code>。</span></span>
          <span className="radio-dot" aria-hidden="true" />
        </button>
        <button type="button" role="radio" aria-checked={mode === 'zip'} className={`export-mode ${mode === 'zip' ? 'selected' : ''}`} onClick={() => { setMode('zip'); setError(null) }} disabled={busy || blocked}>
          <span className="export-mode-icon zip"><FileArchive size={24} /></span>
          <span className="export-mode-text"><strong>ZIP 压缩包</strong><span>生成一个标准 ZIP 文件，适合分享、备份或上传到服务器。</span></span>
          <span className="radio-dot" aria-hidden="true" />
        </button>
      </div>

      {mode === 'folder' ? (
        <div className="export-field">
          <label htmlFor="export-folder-name">新文件夹名称</label>
          <input
            id="export-folder-name"
            className={`plain-input ${folderNameError ? 'invalid' : ''}`}
            value={folderName}
            onChange={(event) => { setFolderName(event.target.value); setError(null) }}
            disabled={busy || blocked}
            spellCheck={false}
            autoComplete="off"
            placeholder="例如 紫晶工坊-数据包"
          />
          {folderNameError ? <p className="field-error" role="alert"><AlertCircle size={14} /><span>{folderNameError}</span></p> : <p className="field-hint">下一步选择父文件夹，软件会创建 <code>所选位置\{folderName || '…'}</code>。为避免覆盖，同名文件夹已存在时会拒绝导出。</p>}
        </div>
      ) : (
        <div className="export-zip-note">
          <FileArchive size={18} />
          <div><span>默认文件名</span><code>{suggestedFileName}</code></div>
          <p>点击导出后会打开 Windows 保存对话框，你可以再修改文件名和保存位置。</p>
        </div>
      )}

      {error && (
        <div className="modal-error" role="alert"><AlertCircle size={18} /><div><strong>导出未完成</strong><span>{error}</span></div></div>
      )}

      <div className="modal-foot">
        <span className="modal-foot-note">不需要联网 · 不修改你的项目保存状态</span>
        <button type="button" className="btn btn-ghost" onClick={close} disabled={busy}>取消</button>
        <button type="button" className="btn btn-primary" onClick={() => void submit()} disabled={busy || blocked || Boolean(folderNameError)}>
          {busy ? <LoaderCircle size={16} className="spin" /> : mode === 'folder' ? <FolderOutput size={16} /> : <FileArchive size={16} />}
          {busy ? '正在写入…' : mode === 'folder' ? '选择父文件夹并导出' : '选择保存位置并导出 ZIP'}
        </button>
      </div>
    </Modal>
  )
}
