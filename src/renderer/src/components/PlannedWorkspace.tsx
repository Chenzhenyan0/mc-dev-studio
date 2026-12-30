import { ArrowRight, Construction, Database } from 'lucide-react'
import type { ModuleKind } from '../store'
import { useStudio } from '../store'

const LABELS: Partial<Record<ModuleKind, { title: string; note: string }>> = {
  resourcepack: { title: '资源包工作台', note: '物品贴图替换、资源包模型与 pack.mcmeta 生成' },
  plugin: { title: '服务端插件工作台', note: 'Paper / Spigot Gradle 工程与 plugin.yml 生成' },
  mod: { title: '模组工程工作台', note: 'Fabric / Forge / NeoForge / Quilt 工程生成' }
}

export default function PlannedWorkspace({ module }: { module: ModuleKind }) {
  const setModule = useStudio((state) => state.setModule)
  const label = LABELS[module] ?? { title: '开发工作台', note: '该工作台' }
  return (
    <div className="planned-workspace">
      <div className="planned-card">
        <span className="planned-icon"><Construction size={34} /></span>
        <span className="section-kicker">WORKBENCH · PLANNED</span>
        <h1>{label.title}</h1>
        <h2>规划中，暂不提供服务</h2>
        <p>{label.note}将在后续版本开放。本轮请先在数据包工作台中完成配方、函数与标签编辑。</p>
        <button type="button" className="btn btn-primary" onClick={() => setModule('datapack')}>
          <Database size={16} />返回数据包工作台<ArrowRight size={15} />
        </button>
      </div>
    </div>
  )
}
