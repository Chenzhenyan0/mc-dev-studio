import { FileArchive, Info } from 'lucide-react'
import type { Project } from '../../../shared/domain/types'
import { packMetaFormatText } from '../../../shared/minecraft/packmeta'
import { useStudio } from '../store'

export default function ImportedBanner({ project }: { project: Project }) {
  const setView = useStudio((state) => state.setView)
  if (!project.imported) return null
  const info = project.imported
  const fileCount = Object.keys(info.files).length
  return (
    <div className="imported-banner">
      <span className="imported-banner-icon"><FileArchive size={17} /></span>
      <div className="imported-banner-text">
        <strong>已读取「{info.sourceName}」的 pack.mcmeta</strong>
        <span>数据包格式 {packMetaFormatText(info.meta)} · {info.meta.description ? `描述“${info.meta.description}”` : '原描述为空'} · 共 {fileCount} 个文件，{project.recipes.length} 个配方可编辑{info.skipped.length > 0 ? `，${info.skipped.length} 个条目原样保留` : '，未知文件原样保留'}</span>
      </div>
      <button type="button" className="imported-banner-btn" onClick={() => setView('settings')}><Info size={14} />查看导入详情</button>
    </div>
  )
}
