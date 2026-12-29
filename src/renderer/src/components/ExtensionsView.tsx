import { ArrowRight, Boxes, CheckCircle2, Code2, Hammer, Layers3, Lock, Palette, Puzzle, Sparkles } from 'lucide-react'
import { EXTENSION_KIND_LABEL, EXTENSIONS, type ExtensionKind, type StudioExtension } from '../../../shared/extensions/registry'
import { useStudio, type ModuleKind } from '../store'

const KIND_ICON: Record<ExtensionKind, typeof Boxes> = {
  'data-pack': Boxes,
  'resource-pack': Palette,
  'server-plugin': Hammer,
  mod: Boxes,
  assistant: Sparkles
}

const EXTENSION_ICON: Record<string, typeof Boxes> = {
  'data-pack.recipes': Layers3,
  'data-pack.loot-table': Boxes,
  'data-pack.advancement': Puzzle,
  'data-pack.function': Code2,
  'resource-pack.editor': Palette,
  'server-plugin.paper-scaffold': Hammer,
  'mod.multiloader': Boxes,
  'ai.assistant': Sparkles
}

function ExtensionCard({ item }: { item: StudioExtension }) {
  const active = item.status === 'available'
  const setModule = useStudio((state) => state.setModule)
  const Icon = EXTENSION_ICON[item.id] ?? KIND_ICON[item.kind]
  return (
    <article className={`ext-card ${active ? 'available' : 'planned'} ${item.kind === 'server-plugin' ? 'server' : ''}`}>
      <div className="ext-card-top">
        <span className={`ext-icon ${item.kind}`}><Icon size={22} /></span>
        <div className="ext-tags">
          <span className={`ext-status ${active ? 'on' : 'off'}`}>{active ? <><CheckCircle2 size={13} />已启用</> : <><Lock size={12} />规划中</>}</span>
          <span className="ext-kind">{EXTENSION_KIND_LABEL[item.kind]}</span>
        </div>
      </div>
      <h3>{item.title}</h3>
      <p>{item.summary}</p>
      <div className="ext-capabilities">
        {item.capabilities.map((capability) => <span key={capability}>{capability}</span>)}
      </div>
      <div className="ext-boundary">
        <span>模块边界</span>
        <code>{item.boundary}</code>
      </div>
      {item.kind === 'server-plugin' && active && (
        <div className="ext-arch-note">已实现 Paper / Spigot 工程的 Gradle 构建脚本、<code>plugin.yml</code> 与 Java 主类生成；实际服务器加载仍需在目标 JDK/服务端验证。</div>
      )}
      {active && item.entry && item.entry !== 'recipes' && (
        <button type="button" className="btn btn-ghost btn-small ext-open" onClick={() => setModule(item.entry as ModuleKind)}>打开{item.kind === 'mod' ? '模组' : item.kind === 'resource-pack' ? '资源包' : item.kind === 'assistant' ? 'AI' : '插件'}工作台<ArrowRight size={14} /></button>
      )}
    </article>
  )
}

export default function ExtensionsView() {
  const setView = useStudio((state) => state.setView)
  const available = EXTENSIONS.filter((item) => item.status === 'available')
  const planned = EXTENSIONS.filter((item) => item.status === 'planned')

  return (
    <div className="view-scroll">
      <div className="view-head">
        <span className="section-kicker">ARCHITECTURE · MODULES</span>
        <h1>扩展工坊</h1>
        <p>MC Dev Studio 按“内容域 + 独立模块”组织。数据包、资源包、服务端插件、四加载器模组工程与 AI 开发助手都已接入同一个应用；尚未实现的编辑器仍明确标注为规划中。</p>
      </div>

      <div className="ext-summary-strip">
        <div><strong>{available.length}</strong><span>个模块已启用</span></div>
        <i />
        <div><strong>{planned.length}</strong><span>个模块已预留边界</span></div>
        <i />
        <div><strong>5</strong><span>个模块入口，含 AI 助手</span></div>
      </div>

      <section className="ext-section">
        <div className="ext-section-title"><h2>现在可以使用</h2><span>可用模块会真正读写项目与文件</span></div>
        <div className="ext-grid ext-available-grid">
          {available.map((item) => <ExtensionCard key={item.id} item={item} />)}
        </div>
        <button type="button" className="btn btn-primary ext-go" onClick={() => setView('recipes')}>回到配方工作台<ArrowRight size={16} /></button>
      </section>

      <section className="ext-section">
        <div className="ext-section-title"><h2>已预留的扩展模块</h2><span>以下均为规划中的架构边界，首版未实现</span></div>
        <div className="ext-grid">
          {planned.map((item) => <ExtensionCard key={item.id} item={item} />)}
        </div>
      </section>

      <section className="panel architecture-panel">
        <div className="architecture-copy">
          <span className="section-kicker">WHY MODULAR</span>
          <h2>为什么先留边界？</h2>
          <p>数据包、资源包与服务端插件的产物、校验规则和输出目录都不同。把它们拆成独立模块，后续新增战利品表或 Paper 脚手架时，不需要改动配方编辑器和导出管线。</p>
        </div>
        <div className="architecture-flow" aria-label="架构分层示意">
          <span>React 中文界面</span><b>→</b>
          <span>项目状态与校验</span><b>→</b>
          <span>独立领域模块</span><b>→</b>
          <span>受控文件导出</span>
        </div>
      </section>
    </div>
  )
}
