import { FileCode2, Plus, X } from 'lucide-react'
import { useStudio } from '../store'

interface DataPackTabsProps {
  onClose: (id: string) => void
}

export default function DataPackTabs({ onClose }: DataPackTabsProps) {
  const instances = useStudio((state) => state.instances)
  const activeInstanceId = useStudio((state) => state.activeInstanceId)
  const project = useStudio((state) => state.project)
  const revision = useStudio((state) => state.revision)
  const savedRevision = useStudio((state) => state.savedRevision)
  const projectPath = useStudio((state) => state.projectPath)
  const switchInstance = useStudio((state) => state.switchInstance)
  const startNewProject = useStudio((state) => state.startNewProject)

  return (
    <div className="datapack-tabs" role="tablist" aria-label="数据包实例页签">
      <span className="datapack-tabs-label"><FileCode2 size={13} />实例</span>
      <div className="datapack-tabs-list">
        {instances.map((instance) => {
          const active = instance.id === activeInstanceId
          const title = (active ? project.name : instance.project.name) || '未命名数据包'
          const dirty = active ? revision !== savedRevision : instance.revision !== instance.savedRevision
          const path = active ? projectPath : instance.projectPath
          return (
            <div key={instance.id} className={`datapack-tab ${active ? 'active' : ''}`}>
              <button
                type="button"
                role="tab"
                aria-selected={active}
                className="datapack-tab-main"
                onClick={() => switchInstance(instance.id)}
                title={path ? `${title}\n${path}` : title}
              >
                <span className="datapack-tab-dot" aria-hidden="true" />
                <span className="datapack-tab-title">{title}</span>
                {dirty && <span className="datapack-tab-dirty" aria-label="有未保存修改">●</span>}
              </button>
              <button
                type="button"
                className="datapack-tab-close"
                aria-label={`关闭实例 ${title}`}
                title="关闭实例"
                onClick={(event) => { event.stopPropagation(); onClose(instance.id) }}
              >
                <X size={12} />
              </button>
            </div>
          )
        })}
      </div>
      <button type="button" className="datapack-tab-add" onClick={() => startNewProject()} title="新建数据包实例" aria-label="新建数据包实例">
        <Plus size={15} />
      </button>
    </div>
  )
}
