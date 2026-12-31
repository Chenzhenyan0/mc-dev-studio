import { useState } from 'react'
import { ArrowRight, Boxes, Code2, Hammer, Layers3, Lock, Palette, Puzzle, Search, Sparkles } from 'lucide-react'
import { EXTENSION_KIND_LABEL, EXTENSIONS, type ExtensionKind, type StudioExtension } from '../../../shared/extensions/registry'
import { useStudio } from '../store'

const KIND_ICON: Record<ExtensionKind, typeof Boxes> = {
  'data-pack': Boxes,
  'resource-pack': Palette,
  'server-plugin': Hammer,
  mod: Boxes,
  assistant: Sparkles
}

const EXTENSION_ICON: Record<string, typeof Boxes> = {
  'data-pack.recipes': Layers3,
  'data-pack.advancement': Puzzle,
  'data-pack.function': Code2
}

function ExtensionCard({ item }: { item: StudioExtension }) {
  const active = item.status === 'available'
  const setModule = useStudio((state) => state.setModule)
  const Icon = EXTENSION_ICON[item.id] ?? KIND_ICON[item.kind]
  const entry = item.entry
  const label = entry === 'lab' ? '打开数据模板' : entry === 'assistant' ? '打开 AI 助手' : entry === 'functions' ? '打开函数与标签' : '打开配方工作台'
  function openTool() {
    if (!active) return
    if (entry === 'assistant') setModule('assistant')
    if (entry === 'functions' || entry === 'recipes' || entry === 'lab') {
      setModule('datapack')
      useStudio.getState().setView(entry)
    }
  }
  return (
    <article className={`ext-card ${active ? 'available' : 'planned'}`}>
      <div className="ext-card-top">
        <span className={`ext-icon ${item.kind}`}><Icon size={22} /></span>
        <span className="ext-kind">{EXTENSION_KIND_LABEL[item.kind]}</span>
        {!active && <span className="ext-status"><Lock size={12} />规划中</span>}
      </div>
      <h3>{item.title}</h3>
      <p>{item.summary}</p>
      <details className="ext-details">
        <summary>功能与模块路径</summary>
        <ul>{item.capabilities.map((capability) => <li key={capability}>{capability}</li>)}</ul>
        <code>{item.boundary}</code>
      </details>
      {active && entry && <button type="button" className="btn btn-ghost ext-open" onClick={openTool}>{label}<ArrowRight size={15} /></button>}
    </article>
  )
}

export default function ExtensionsView() {
  const [query, setQuery] = useState('')
  const term = query.trim().toLowerCase()
  const matches = EXTENSIONS.filter((item) => [item.title, item.summary, EXTENSION_KIND_LABEL[item.kind], ...item.capabilities]
    .some((text) => text.toLowerCase().includes(term)))
  return (
    <div className="view-scroll extensions-view">
      <div className="view-head">
        <div><h1>扩展工坊</h1><p>选择工具继续编辑当前项目，或查看规划中的功能。</p></div>
        <div className="palette-search">
          <Search size={16} />
          <input type="search" aria-label="搜索扩展" placeholder="搜索扩展名称或功能" value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
      </div>
      {(['available', 'planned'] as const).map((status) => {
        const items = matches.filter((item) => item.status === status)
        if (!items.length) return null
        return (
          <section key={status} className="ext-section">
            <h2>{status === 'available' ? '可用工具' : '规划中'}<span>{items.length}</span></h2>
            <div className="ext-grid">
              {items.map((item) => <ExtensionCard key={item.id} item={item} />)}
            </div>
          </section>
        )
      })}
      {!matches.length && <p role="status">没有匹配的扩展。<button className="link-btn" type="button" onClick={() => setQuery('')}>清空搜索</button></p>}
    </div>
  )
}
