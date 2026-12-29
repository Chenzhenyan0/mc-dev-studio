import { AlertCircle, Code2, FileArchive, FileJson2, FileText, FolderOutput, Image as ImageIcon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { VirtualFile } from '../../../shared/modules/virtual'
import JsonCode from './JsonCode'

interface ModulePreviewProps {
  kindLabel: string
  files: VirtualFile[]
  errors: string[]
  warnings?: string[]
  onExport: (mode: 'folder' | 'zip') => void
}

function fileIcon(file: VirtualFile) {
  if (file.path.endsWith('.json')) return <FileJson2 size={14} />
  if (file.path.endsWith('.png')) return <ImageIcon size={14} />
  if (/\.(java|gradle|properties|toml|json|yml|md)$/.test(file.path)) return <Code2 size={14} />
  return <FileText size={14} />
}

function preferredFile(files: VirtualFile[]): string {
  return files.find((file) => file.path.endsWith('.java'))?.path
    ?? files.find((file) => file.path.endsWith('build.gradle'))?.path
    ?? files.find((file) => file.path.endsWith('.json'))?.path
    ?? files[0]?.path
    ?? ''
}

export default function ModulePreview({ kindLabel, files, errors, warnings = [], onExport }: ModulePreviewProps) {
  const [selectedPath, setSelectedPath] = useState(() => preferredFile(files))
  const selected = useMemo(() => files.find((file) => file.path === selectedPath) ?? files[0], [files, selectedPath])

  useEffect(() => {
    if (!files.some((file) => file.path === selectedPath)) setSelectedPath(preferredFile(files))
  }, [files, selectedPath])

  const hasErrors = errors.length > 0 || files.length === 0
  return (
    <aside className="preview-pane module-preview-pane" aria-label={`${kindLabel}工程文件预览`}>
      <div className="preview-head">
        <div>
          <span className="preview-kicker">GENERATED PROJECT</span>
          <h2>{kindLabel}文件预览</h2>
        </div>
        <span className={`preview-state ${hasErrors ? 'invalid' : 'valid'}`}><i />{hasErrors ? '待修正' : `${files.length} 个文件`}</span>
      </div>

      {hasErrors ? (
        <div className="module-preview-error">
          <span className="preview-error-icon"><AlertCircle size={24} /></span>
          <strong>{files.length === 0 ? '工程还不能生成' : `还有 ${errors.length} 项问题`}</strong>
          <span>修正左侧字段后，这里会列出完整工程结构和文件内容。</span>
          <ul>
            {errors.slice(0, 8).map((message, index) => <li key={`${message}-${index}`}>{message}</li>)}
            {errors.length > 8 && <li>另有 {errors.length - 8} 项问题。</li>}
          </ul>
        </div>
      ) : (
        <>
          <div className="module-file-list" role="listbox" aria-label="生成文件列表">
            {files.map((file) => (
              <button type="button" role="option" aria-selected={selected?.path === file.path} key={file.path} className={`module-file ${selected?.path === file.path ? 'active' : ''}`} onClick={() => setSelectedPath(file.path)} title={file.path}>
                {fileIcon(file)}
                <span>{file.path}</span>
              </button>
            ))}
          </div>
          <div className="module-code-area">
            {selected?.base64 ? (
              <div className="module-image-preview">
                <img src={`data:image/png;base64,${selected.base64}`} alt={selected.path} />
                <span>{selected.path}</span>
                <small>{Math.round((selected.base64.length * 3) / 4 / 1024 * 10) / 10} KB · PNG</small>
              </div>
            ) : selected?.path.endsWith('.json') ? (
              <JsonCode value={selected.text ?? ''} ariaLabel={`${selected.path} 预览`} />
            ) : (
              <pre className="module-text-code">{selected?.text ?? ''}</pre>
            )}
          </div>
        </>
      )}

      {warnings.length > 0 && (
        <div className="preview-warnings"><div className="preview-warnings-title"><AlertCircle size={14} /><span>{warnings.length} 条提醒</span></div>{warnings.slice(0, 3).map((message, index) => <p key={index}>{message}</p>)}</div>
      )}

      <div className="preview-meta">
        <div className="preview-summary-row"><span><FileArchive size={14} />总计 {files.length} 个文件</span><span className={hasErrors ? 'blocked' : 'ready'}>{hasErrors ? `${errors.length} 个问题待修正` : '可导出'}</span></div>
      </div>

      <div className="preview-actions">
        <button type="button" className="btn btn-dark" onClick={() => onExport('folder')} disabled={hasErrors}>
          <FolderOutput size={17} /><span><strong>导出文件夹</strong><small>生成完整工程目录</small></span>
        </button>
        <button type="button" className="btn btn-accent" onClick={() => onExport('zip')} disabled={hasErrors}>
          <FileArchive size={17} /><span><strong>导出 ZIP</strong><small>打包完整工程文件</small></span>
        </button>
      </div>
      <div className="preview-footnote"><span>预览内容由当前表单实时生成；导出时主进程会再次校验并写入磁盘。</span></div>
    </aside>
  )
}
