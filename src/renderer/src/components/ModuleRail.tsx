// Lucian UX/UI Prompt #040 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#040
import { useLayoutEffect, useRef, useState } from 'react'
import { Boxes, Database, Gamepad2, LoaderCircle, Palette, Puzzle, Server, Sparkles } from 'lucide-react'
import { useAssets } from '../assetStore'
import { useStudio, type ModuleKind } from '../store'
import AssetSourceModal from './AssetSourceModal'

const MODULE_META: Array<{ id: ModuleKind; label: string; icon: typeof Database; hint: string }> = [
  { id: 'datapack', label: '数据包', icon: Database, hint: '配方、命名空间与 pack.mcmeta' },
  { id: 'resourcepack', label: '资源包', icon: Palette, hint: '物品贴图与 pack.mcmeta' },
  { id: 'plugin', label: '服务端插件', icon: Server, hint: 'Paper / Spigot Gradle 工程' },
  { id: 'mod', label: '模组', icon: Boxes, hint: 'Fabric / Forge / NeoForge / Quilt' },
  { id: 'assistant', label: 'AI 助手', icon: Sparkles, hint: 'OpenAI 兼容模型辅助' },
  { id: 'extensions', label: '扩展', icon: Puzzle, hint: '可用与规划中的工作台扩展' }
]
const PLANNED_MODULES = new Set<ModuleKind>(['resourcepack', 'plugin', 'mod'])

export default function ModuleRail({ activeVersion }: { activeVersion: string }) {
  const module = useStudio((state) => state.module)
  const setModule = useStudio((state) => state.setModule)
  const status = useAssets((state) => state.status)
  const info = useAssets((state) => state.info)
  const [sourceOpen, setSourceOpen] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const list = listRef.current
    const active = list?.querySelector<HTMLButtonElement>('[aria-current="page"]')
    if (list && active) list.style.setProperty('--module-y', `${active.offsetTop}px`)
  }, [module])
  const title = status === 'ready'
    ? `原版贴图源：Java ${info?.assetVersion}（${info?.itemTextures ?? 0} 个物品贴图）。点击更换素材来源。`
    : status === 'downloading'
      ? '正在从在线源下载 Minecraft 客户端…'
      : status === 'loading'
        ? '正在读取本机官方客户端贴图…'
        : `原版贴图不可用：${info?.error ?? '未找到客户端 jar'}。点击选择本地或在线获取。`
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
              className={`module-rail-item ${module === item.id ? 'active' : ''} ${PLANNED_MODULES.has(item.id) ? 'planned' : ''}`}
              onClick={() => setModule(item.id)}
              title={`${item.label} · ${PLANNED_MODULES.has(item.id) ? '规划中，暂不提供服务' : item.hint}`}
              aria-current={module === item.id ? 'page' : undefined}
            >
              <Icon size={20} />
              <span>{item.label}</span>
            </button>
          )
        })}
      </div>
      <button type="button" className={`asset-source-btn ${status}`} onClick={() => setSourceOpen(true)} title={title} aria-label="获取 Minecraft 原版客户端素材">
        {status === 'loading' || status === 'downloading' ? <LoaderCircle size={16} className="spin" /> : <Gamepad2 size={16} />}
        <span className="asset-source-label">原版</span>
        <span className="asset-dot" />
      </button>
      <AssetSourceModal open={sourceOpen} version={activeVersion} onClose={() => setSourceOpen(false)} />
    </aside>
  )
}
