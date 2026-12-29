import { ArrowRight, FileArchive, Info, LayoutGrid, List, Plus, Sparkles } from 'lucide-react'

export default function EmptyWorkspace({ imported = false, onAdd, onImport }: { imported?: boolean; onAdd: (kind: 'shaped' | 'shapeless') => void; onImport: () => void }) {
  return (
    <div className="empty-workspace">
      <div className="empty-hero">
        <div className="empty-illustration" aria-hidden="true">
          <span className="mini-slot filled"><i className="mini-gem" /></span>
          <span className="mini-slot filled"><i className="mini-gold" /></span>
          <span className="mini-slot filled"><i className="mini-gem" /></span>
          <span className="mini-slot filled"><i className="mini-gold" /></span>
          <span className="mini-slot center"><Sparkles size={20} /></span>
          <span className="mini-slot filled"><i className="mini-gold" /></span>
          <span className="mini-slot filled"><i className="mini-gem" /></span>
          <span className="mini-slot filled"><i className="mini-gold" /></span>
          <span className="mini-slot filled"><i className="mini-gem" /></span>
          <span className="mini-arrow"><ArrowRight size={22} /></span>
          <span className="mini-slot result"><i className="mini-apple" /></span>
        </div>
        <span className="section-kicker">{imported ? 'IMPORTED PACK · YOUR TURN' : 'FRESH DATA PACK'}</span>
        <h1>{imported ? '这个数据包已载入，等待你的新配方' : '从第一个合成配方开始'}</h1>
        <p>
          {imported
            ? '导入的数据包中，没有找到可以直接转成表单的有序或无序工作台配方；原始文件已经原样保留。你可以在这里添加新的配方，导出时它们会一起写入数据包。'
            : '选择一种合成方式，用 3×3 工作台放材料、选产物。右侧会实时显示通过 Schema 校验的 JSON，随时可以导出为数据包。'}
        </p>
        <div className="empty-actions">
          <button type="button" className="empty-action primary" onClick={() => onAdd('shaped')}>
            <span className="empty-action-icon"><LayoutGrid size={22} /></span>
            <span><strong>新建有序合成</strong><small>摆放位置影响产物，例如工具、盔甲和机器</small></span>
            <Plus size={18} />
          </button>
          <button type="button" className="empty-action" onClick={() => onAdd('shapeless')}>
            <span className="empty-action-icon"><List size={22} /></span>
            <span><strong>新建无序合成</strong><small>只看材料种类与数量，例如木板、火把和面包</small></span>
            <Plus size={18} />
          </button>
        </div>
        {imported && (
          <button type="button" className="empty-import-again" onClick={onImport}><FileArchive size={15} />导入其他数据包</button>
        )}
      </div>
      <div className="empty-steps">
        <div><span>1</span><strong>填写配方名和命名空间</strong><p>它们决定配方在数据包里的保存路径。</p></div>
        <div><span>2</span><strong>放入材料并选择产物</strong><p>离线搜索原版物品，支持中文名和英文 ID。</p></div>
        <div><span>3</span><strong>查看右侧实时预览</strong><p>通过校验后导出文件夹或 ZIP，进游戏测试。</p></div>
      </div>
      <div className="empty-help"><Info size={15} /><span>不确定从哪里开始？左侧的示例项目“紫晶工坊”包含两种配方，可以先打开看看；新建空白项目会替换当前内容。</span></div>
    </div>
  )
}
