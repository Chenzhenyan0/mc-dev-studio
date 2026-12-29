import { AlertCircle, Archive, CheckCircle2, FileArchive, FolderOutput, LoaderCircle, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { validateProjectName } from '../../../shared/domain/paths'
import type { ModuleBundleKind } from '../../../shared/ipc'
import Modal, { ModalCloseButton } from './Modal'

interface ModuleExportModalProps {
  open: boolean
  kind: ModuleBundleKind
  kindLabel: string
  payload: unknown
  suggestedFolderName: string
  suggestedFileName: string
  errors: string[]
  warnings: string[]
  initialMode: 'folder' | 'zip'
  onClose: () => void
}

export default function ModuleExportModal({ open, kind, kindLabel, payload, suggestedFolderName, suggestedFileName, errors, warnings, initialMode, onClose }: ModuleExportModalProps) {
  const [mode, setMode] = useState<'folder' | 'zip'>(initialMode)
  const [folderName, setFolderName] = useState(suggestedFolderName)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [result, setResult] = useState<{ path: string; fileCount: number } | null>(null)

  useEffect(() => {
    if (open) {
      setMode(initialMode)
      setFolderName(suggestedFolderName)
      setBusy(false)
      setMessage(null)
      setResult(null)
    }
  }, [open, initialMode, suggestedFolderName])

  const nameError = mode === 'folder' ? validateProjectName(folderName) : null
  const blocked = errors.length > 0

  async function submit() {
    if (busy || blocked || nameError) return
    setBusy(true)
    setMessage(null)
    try {
      const request = { kind, payload, folderName }
      const response = mode === 'folder'
        ? await window.studio.exportModuleFolder(request)
        : await window.studio.exportModuleZip({ ...request, suggestedFileName })
      if (response.ok) setResult({ path: response.path, fileCount: response.fileCount })
      else if (!response.canceled) setMessage(response.error ?? '导出失败，请重试。')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '导出时发生未知错误。')
    } finally {
      setBusy(false)
    }
  }

  if (result) {
    return (
      <Modal open={open} onClose={onClose} labelledBy="module-export-success" size="md">
        <div className="export-success">
          <span className="export-success-icon"><CheckCircle2 size={36} /></span>
          <span className="section-kicker">PROJECT EXPORT COMPLETE</span>
          <h2 id="module-export-success">工程已成功导出</h2>
          <p>{kindLabel}工程已写入磁盘，共 {result.fileCount} 个文件。</p>
          <div className="export-path-box"><span>导出位置</span><code>{result.path}</code></div>
          <div className="export-success-actions">
            <button type="button" className="btn btn-primary" onClick={() => void window.studio.revealPath(result.path)}>在资源管理器中显示</button>
            <button type="button" className="btn btn-ghost" onClick={() => setResult(null)}>再导出一份</button>
            <button type="button" className="btn btn-ghost" onClick={onClose}>继续编辑</button>
          </div>
        </div>
      </Modal>
    )
  }

  return (
    <Modal open={open} onClose={() => !busy && onClose()} labelledBy="module-export-title" size="lg" busy={busy}>
      <div className="modal-head">
        <div>
          <span className="section-kicker">EXPORT PROJECT</span>
          <h2 id="module-export-title">导出{kindLabel}</h2>
          <p>生成的文件会经过主进程校验后写入磁盘。已有同名文件夹不会覆盖。</p>
        </div>
        <ModalCloseButton onClick={onClose} disabled={busy} />
      </div>
      {blocked ? (
        <div className="export-blockers" role="alert">
          <div className="export-blockers-head"><AlertCircle size={19} /><div><strong>还有 {errors.length} 个问题需要先修正</strong><span>请先处理左侧字段提示。</span></div></div>
          <ul>{errors.slice(0, 8).map((error, index) => <li key={index}>{error}</li>)}{errors.length > 8 && <li>另有 {errors.length - 8} 个问题。</li>}</ul>
        </div>
      ) : (
        <div className="export-ready" role="status"><CheckCircle2 size={17} /><span><strong>校验通过。</strong>可以导出一个完整的{kindLabel}工程。</span></div>
      )}
      {warnings.length > 0 && <div className="export-warning"><AlertCircle size={15} /><div><strong>{warnings.length} 条提醒</strong><span>{warnings.slice(0, 2).join(' ')}</span></div></div>}
      <div className="export-mode-label">选择导出方式</div>
      <div className="export-modes" role="radiogroup" aria-label="导出方式">
        <button type="button" role="radio" aria-checked={mode === 'folder'} className={`export-mode ${mode === 'folder' ? 'selected' : ''}`} onClick={() => setMode('folder')} disabled={busy || blocked}>
          <span className="export-mode-icon folder"><FolderOutput size={24} /></span>
          <span className="export-mode-text"><strong>工程文件夹</strong><span>在所选父目录中创建完整目录，适合直接打开或继续开发。</span></span><span className="radio-dot" />
        </button>
        <button type="button" role="radio" aria-checked={mode === 'zip'} className={`export-mode ${mode === 'zip' ? 'selected' : ''}`} onClick={() => setMode('zip')} disabled={busy || blocked}>
          <span className="export-mode-icon zip"><FileArchive size={24} /></span>
          <span className="export-mode-text"><strong>ZIP 压缩包</strong><span>生成一个可分享、备份的完整工程压缩包。</span></span><span className="radio-dot" />
        </button>
      </div>
      {mode === 'folder' ? (
        <div className="export-field">
          <label htmlFor="module-export-folder">新文件夹名称</label>
          <input id="module-export-folder" className={`plain-input ${nameError ? 'invalid' : ''}`} value={folderName} onChange={(event) => setFolderName(event.target.value)} disabled={busy || blocked} autoComplete="off" />
          {nameError ? <p className="field-error" role="alert">{nameError}</p> : <p className="field-hint">同名文件夹已存在时会拒绝导出，避免覆盖已有工程。</p>}
        </div>
      ) : (
        <div className="export-zip-note"><Archive size={18} /><div><span>默认文件名</span><code>{suggestedFileName}</code></div><p>保存时会打开 Windows 保存对话框，可修改文件名和位置。</p></div>
      )}
      {message && <div className="modal-error" role="alert"><AlertCircle size={18} /><div><strong>导出未完成</strong><span>{message}</span></div></div>}
      <div className="modal-foot">
        <span className="modal-foot-note">文件只写入你选择的本地位置</span>
        <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>取消</button>
        <button type="button" className="btn btn-primary" onClick={() => void submit()} disabled={busy || blocked || Boolean(nameError)}>{busy ? <LoaderCircle size={16} className="spin" /> : mode === 'folder' ? <FolderOutput size={16} /> : <FileArchive size={16} />}{busy ? '正在写入…' : mode === 'folder' ? '选择父文件夹并导出' : '选择保存位置并导出 ZIP'}</button>
      </div>
    </Modal>
  )
}
