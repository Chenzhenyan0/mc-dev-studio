import { Boxes, Database, Image as ImageIcon, LoaderCircle, Palette, Server } from 'lucide-react'
import { useAssets } from '../assetStore'
import { useStudio, type ModuleKind } from '../store'

const MODULE_META: Array<{ id: ModuleKind; label: string; icon: typeof Database; hint: string }> = [
  { id: 'datapack', label: '数据包', icon: Database, hint: '配方、命名空间与 pack.mcmeta' },
  { id: 'resourcepack', label: '资源包', icon: Palette, hint: '物品贴图与 pack.mcmeta' },
  { id: 'plugin', label: '服务端插件', icon: Server, hint: 'Paper / Spigot Gradle 工程' },
  { id: 'mod', label: '模组', icon: Boxes, hint: 'Fabric / Forge / NeoForge / Quilt' }
]

export default function ModuleRail({ activeVersion }: { activeVersion: string }) {
  const module = useStudio((state) => state.module)
  const setModule = useStudio((state) => state.setModule)
  const status = useAssets((state) => state.status)
  const info = useAssets((state) => state.info)
  const chooseJar = useAssets((state) => state.chooseJar)
  const title = status === 'ready'
    ? `原版贴图源：Java ${info?.assetVersion}（${info?.itemTextures ?? 0} 个物品贴图）。点击更换客户端 jar。`
    : status === 'loading'
      ? '正在读取本机官方客户端贴图…'
      : `原版贴图不可用：${info?.error ?? '未找到客户端 jar'}。点击选择官方客户端 jar。`
  return (
    <aside className="module-rail" aria-label="开发模块">
      <div className="module-rail-list">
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
      <button type="button" className={`asset-source-btn ${status}`} onClick={() => void chooseJar(activeVersion)} title={title} aria-label="选择 Minecraft 官方客户端 jar">
        {status === 'loading' ? <LoaderCircle size={17} className="spin" /> : <ImageIcon size={17} />}
        <span className="asset-dot" />
      </button>
    </aside>
  )
}
