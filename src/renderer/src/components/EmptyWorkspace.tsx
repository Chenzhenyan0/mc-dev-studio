import { FileArchive, LayoutGrid, List, Plus } from 'lucide-react'
import CrystalMark from './CrystalMark'

interface EmptyProps {
  imported?: boolean
  onAdd: (kind: 'shaped' | 'shapeless') => void
  onImport: () => void
}

export default function EmptyWorkspace({ imported = false, onAdd, onImport }: EmptyProps) {
  return (
    <div className="starter-scroll">
      <section className="starter">
        <div className="starter-crystal"><CrystalMark size={100} /></div>
        <h1>{imported ? '在已导入的数据包中添加配方' : '从第一个合成配方开始'}</h1>
        <p>{imported ? '没有可直接编辑的工作台配方。原始文件会保留，并与新配方一起导出。' : '选择合成方式，放入材料并指定产物。编辑时可以随时查看生成的 JSON。'}</p>
        <div className="starter-choices">
          <button type="button" onClick={() => onAdd('shaped')}>
            <LayoutGrid size={22} /><span><strong>新建有序合成</strong><small>按 3 × 3 的格子摆放材料，例如制作工具。</small></span><Plus size={17} />
          </button>
          <button type="button" onClick={() => onAdd('shapeless')}>
            <List size={22} /><span><strong>新建无序合成</strong><small>只看材料和数量，不限制位置，例如混合染料。</small></span><Plus size={17} />
          </button>
        </div>
        <button type="button" className="btn btn-ghost" onClick={onImport}>
          <FileArchive size={16} />{imported ? '导入其他数据包' : '导入已有数据包'}
        </button>
        {!imported && <p>启动时的示例项目「紫晶工坊」包含两种合成方式，可切换页签对照查看。</p>}
      </section>
    </div>
  )
}
