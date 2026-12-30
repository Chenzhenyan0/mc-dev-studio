import { Download, FilePlus2, FolderOpen, PackageOpen, Save } from 'lucide-react'
import appIcon from '../assets/app-icon.png'
import type { ModuleKind } from '../store'

interface TopBarProps {
  module: ModuleKind
  projectName: string
  statusLabel: string
  statusKind: 'dirty' | 'saved' | 'neutral'
  exportLabel: string
  showDataPackActions: boolean
  showExport?: boolean
  onNew: () => void
  onOpen: () => void
  onImport: () => void
  onSave: () => void
  onExport: () => void
}

export default function TopBar({ module, projectName, statusLabel, statusKind, exportLabel, showDataPackActions, showExport = true, onNew, onOpen, onImport, onSave, onExport }: TopBarProps) {
  return (
    <header className="topbar">
      <div className="brand-lockup" aria-label="MC Dev Studio">
        <span className="brand-mark"><img src={appIcon} alt="" /></span>
        <span className="brand-text">
          <strong>MC Dev Studio</strong>
          <span>Minecraft Java 版</span>
        </span>
      </div>

      <div className="top-project" title={projectName || '未命名工程'}>
        <span className="top-project-name">{projectName || '未命名工程'}</span>
        <span className={`save-state ${statusKind}`}><i />{statusLabel}</span>
      </div>

      <nav className="top-actions" aria-label="项目操作">
        {showDataPackActions && (
          <>
            <button type="button" className="top-btn icon-btn" onClick={onNew} title="新建空白数据包项目" aria-label="新建空白数据包项目"><FilePlus2 size={17} /></button>
            <button type="button" className="top-btn" onClick={onOpen} title="打开本地 .mcstudio 数据包项目"><FolderOpen size={16} />打开项目</button>
            <button type="button" className="top-btn" onClick={onImport} title="导入已有数据包文件夹或 ZIP"><PackageOpen size={16} />导入数据包</button>
            <span className="top-divider" aria-hidden="true" />
            <button type="button" className="top-btn" onClick={onSave} title="保存项目 (Ctrl+S)"><Save size={16} />保存</button>
          </>
        )}
        {showExport && <button type="button" className="top-btn primary" onClick={onExport} title={`${exportLabel} (Ctrl+E)`} data-module={module}><Download size={16} />{exportLabel}</button>}
      </nav>
      <div className="window-controls-space" aria-hidden="true" />
    </header>
  )
}
