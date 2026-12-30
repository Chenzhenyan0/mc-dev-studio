import { AlertCircle, FileArchive, FileCog, FolderInput, HardDrive, LoaderCircle, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import Modal, { ModalCloseButton } from './Modal'

interface ImportModalProps {
  open: boolean
  onClose: () => void
  onImport: (kind: 'project' | 'folder' | 'zip') => Promise<{ ok: boolean; error?: string; canceled?: boolean }>
}

export default function ImportModal({ open, onClose, onImport }: ImportModalProps) {
  const [busy, setBusy] = useState<'project' | 'folder' | 'zip' | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setBusy(null)
      setError(null)
    }
  }, [open])

  async function choose(kind: 'project' | 'folder' | 'zip') {
    if (busy) return
    setBusy(kind)
    setError(null)
    try {
      const result = await onImport(kind)
      if (!result.ok && !result.canceled) setError(result.error ?? '导入失败，请确认所选的是 Minecraft Java 版数据包。')
    } catch (err) {
      setError(err instanceof Error ? err.message : '导入时发生未知错误，请重试。')
    } finally {
      setBusy(null)
    }
  }

  return (
    <Modal open={open} onClose={onClose} labelledBy="import-modal-title" size="md" busy={Boolean(busy)}>
      <div className="modal-head">
        <div>
          <span className="section-kicker">IMPORT DATA PACK</span>
          <h2 id="import-modal-title">导入数据包</h2>
          <p>导入本软件的 <code>.mcstudio</code> 工程文件，或读取完整数据包文件夹 / ZIP。导入完整包会读取 <code>pack.mcmeta</code>、配方与函数，无法表单化的内容仍会原样保留。</p>
        </div>
        <ModalCloseButton onClick={onClose} disabled={Boolean(busy)} />
      </div>

      <div className="import-options">
        <button type="button" className="import-option" onClick={() => choose('project')} disabled={Boolean(busy)} data-initial-focus>
          <span className="import-option-icon folder"><FileCog size={28} /></span>
          <span className="import-option-text">
            <strong>.mcstudio 工程文件</strong>
            <span>恢复本软件保存的完整项目：配方、函数、命名空间、版本与未编辑的原始文件。</span>
          </span>
          <span className="import-option-go">{busy === 'project' ? <LoaderCircle size={18} className="spin" /> : '选择工程文件'}</span>
        </button>
        <button type="button" className="import-option" onClick={() => choose('folder')} disabled={Boolean(busy)}>
          <span className="import-option-icon folder"><FolderInput size={28} /></span>
          <span className="import-option-text">
            <strong>数据包文件夹</strong>
            <span>选择包含 <code>pack.mcmeta</code> 的文件夹，或只包了一层外层文件夹的目录。</span>
          </span>
          <span className="import-option-go">{busy === 'folder' ? <LoaderCircle size={18} className="spin" /> : '选择文件夹'}</span>
        </button>
        <button type="button" className="import-option" onClick={() => choose('zip')} disabled={Boolean(busy)}>
          <span className="import-option-icon zip"><FileArchive size={28} /></span>
          <span className="import-option-text">
            <strong>数据包 ZIP 压缩包</strong>
            <span>支持根目录直接是 <code>pack.mcmeta</code>，也支持 ZIP 内只有一层数据包文件夹。</span>
          </span>
          <span className="import-option-go">{busy === 'zip' ? <LoaderCircle size={18} className="spin" /> : '选择 ZIP 文件'}</span>
        </button>
      </div>

      {error && (
        <div className="modal-error" role="alert">
          <AlertCircle size={18} />
          <div><strong>未能导入</strong><span>{error}</span></div>
        </div>
      )}

      <div className="import-notes">
        <div><ShieldCheck size={16} /><span><strong>无损保留：</strong>无法转成表单的配方（例如带物品标签的材料）和其他文件会按原始字节保留，导出时不会丢失。</span></div>
        <div><HardDrive size={16} /><span><strong>安全读取：</strong>拒绝路径穿越、重名条目与超过大小上限的 ZIP；单个数据包最多读取 128 MB。</span></div>
      </div>

      <div className="modal-foot plain">
        <span className="modal-foot-note">当前支持 Java 1.13–26.4.1 的正式版数据包格式</span>
        <button type="button" className="btn btn-ghost" onClick={onClose} disabled={Boolean(busy)}>取消</button>
      </div>
    </Modal>
  )
}
