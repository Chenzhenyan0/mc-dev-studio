// Lucian UX/UI Prompt #040 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#040
import { useLayoutEffect, useRef } from 'react'
import { Boxes, Database, Gamepad2, LoaderCircle, Palette, Server, Sparkles } from 'lucide-react'
import { useAssets } from '../assetStore'
import { useStudio, type ModuleKind } from '../store'

const MODULE_META: Array<{ id: ModuleKind; label: string; icon: typeof Database; hint: string }> = [
  { id: 'datapack', label: '数据包', icon: Database, hint: '配方、命名空间与 pack.mcmeta' },
  { id: 'resourcepack', label: '资源包', icon: Palette, hint: '物品贴图与 pack.mcmeta' },
  { id: 'plugin', label: '服务端插件', icon: Server, hint: 'Paper / Spigot Gradle 工程' },
  { id: 'mod', label: '模组', icon: Boxes, hint: 'Fabric / Forge / NeoForge / Quilt' },
  { id: 'assistant', label: 'AI 助手', icon: Sparkles, hint: 'OpenAI 兼容模型辅助' }
]

export default function ModuleRail({ activeVersion }: { activeVersion: string }) {
  const module = useStudio((state) => state.module)
  const setModule = useStudio((state) => state.setModule)
  const status = useAssets((state) => state.status)
  const info = useAssets((state) => state.info)
  const chooseJar = useAssets((state) => state.chooseJar)
  const listRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const list = listRef.current
    const active = list?.querySelector<HTMLButtonElement>('[aria-current="page"]')
    if (list && active) list.style.setProperty('--module-y', `${active.offsetTop}px`)
  }, [module])
  const title = status === 'ready'
    ? `原版贴图源：Java ${info?.assetVersion}（${info?.itemTextures ?? 0} 个物品贴图）。点击更换客户端 jar。`
    : status === 'loading'
      ? '正在读取本机官方客户端贴图…'
      : `原版贴图不可用：${info?.error ?? '未找到客户端 jar'}。点击选择官方客户端 jar。`
  return (
    <aside className="module-rail" aria-label="开发模块">
      <div className="module-rail-list" ref={listRef}>
        <span className="module-rail-highlight" aria-hidden="true" />
        {MODULE_META.map((item) => {
          const Icon = item.icon
          return (
            <button
              key={item.id}
              type="button"
              className={`module-rail-item ${module === item.id ? 'active' : ''}`}
              onClick={() => setModule(item.id)}
              title={`${item.label} · ${item.hint}`}
              aria-current={module === item.id ? 'page' : undefined}
            >
              <Icon size={20} />
              <span>{item.label}</span>
            </button>
          )
        })}
      </div>
      <button type="button" className={`asset-source-btn ${status}`} onClick={() => void chooseJar(activeVersion)} title={title} aria-label="选择 Minecraft 官方客户端 jar，读取原版贴图素材">
        {status === 'loading' ? <LoaderCircle size={16} className="spin" /> : <Gamepad2 size={16} />}
        <span className="asset-source-label">原版</span>
        <span className="asset-dot" />
      </button>
    </aside>
  )
}
