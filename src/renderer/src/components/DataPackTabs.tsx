import { useLayoutEffect, useRef } from 'react'
import { FileCode2, PanelRightClose, PanelRightOpen, Plus, X } from 'lucide-react'
import { useStudio } from '../store'

interface DataPackTabsProps {
  onClose: (id: string) => void
  previewOpen: boolean
  onTogglePreview: () => void
}

export default function DataPackTabs({ onClose, previewOpen, onTogglePreview }: DataPackTabsProps) {
  const instances = useStudio((state) => state.instances)
  const activeInstanceId = useStudio((state) => state.activeInstanceId)
  const project = useStudio((state) => state.project)
  const revision = useStudio((state) => state.revision)
  const savedRevision = useStudio((state) => state.savedRevision)
  const projectPath = useStudio((state) => state.projectPath)
  const switchInstance = useStudio((state) => state.switchInstance)
  const startNewProject = useStudio((state) => state.startNewProject)
  const list = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    list.current?.querySelector('.datapack-tab.active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [activeInstanceId, instances.length])

  function navigate(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    const count = instances.length
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? count - 1
      : event.key === 'ArrowLeft' ? (index + count - 1) % count
      : event.key === 'ArrowRight' ? (index + 1) % count : null
    if (next === null || event.altKey || event.metaKey || event.ctrlKey) return
    event.preventDefault()
    switchInstance(instances[next].id)
    list.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus()
  }

  return (
    <div className="datapack-tabs">
      <span className="datapack-tabs-label">数据包实例</span>
      <div className="datapack-tabs-list" ref={list} role="tablist" aria-label="数据包实例页签">
        {instances.map((instance, index) => {
          const active = instance.id === activeInstanceId
          const title = (active ? project.name : instance.project.name) || '未命名数据包'
          const dirty = active ? revision !== savedRevision : instance.revision !== instance.savedRevision
          const path = active ? projectPath : instance.projectPath
          return (
            <div key={instance.id} className={`datapack-tab ${active ? 'active' : ''}`}>
              <button type="button" role="tab" aria-selected={active} tabIndex={active ? 0 : -1}
                className="datapack-tab-main" onKeyDown={(event) => navigate(event, index)}
                onClick={() => switchInstance(instance.id)} title={path ? `${title}\n${path}` : title}>
                <FileCode2 size={15} aria-hidden="true" />
                <span className="datapack-tab-title">{title}</span>
                {dirty && <span className="datapack-tab-dirty" aria-label="有未保存修改">●</span>}
              </button>
              {instances.length > 1 && (
                <button type="button" className="datapack-tab-close" tabIndex={active ? 0 : -1}
                  aria-label={`关闭实例 ${title}`} title="关闭实例" onClick={() => onClose(instance.id)}>
                  <X size={14} />
                </button>
              )}
            </div>
          )
        })}
      </div>
      <button type="button" className="datapack-tab-add" onClick={() => startNewProject()} title="新建数据包实例 (Ctrl+N)" aria-label="新建数据包实例">
        <Plus size={16} />
      </button>
      <button type="button" className="preview-toggle" aria-expanded={previewOpen} aria-controls="output-preview" onClick={onTogglePreview}>
        {previewOpen ? <PanelRightClose size={15} /> : <PanelRightOpen size={15} />}
        {previewOpen ? '收起预览' : '展开预览'}
      </button>
    </div>
  )
}
