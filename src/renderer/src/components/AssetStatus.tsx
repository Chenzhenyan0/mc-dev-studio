import { AlertCircle, Image as ImageIcon, LoaderCircle, RefreshCw } from 'lucide-react'
import { useAssets } from '../assetStore'

export function AssetStatusPill() {
  const status = useAssets((state) => state.status)
  const info = useAssets((state) => state.info)
  if (status === 'ready') {
    return <span className="asset-status-pill ready"><ImageIcon size={13} />原版材质 · Java {info?.assetVersion}</span>
  }
  return null
}

export default function AssetStatusNotice({ version }: { version: string }) {
  const status = useAssets((state) => state.status)
  const info = useAssets((state) => state.info)
  const chooseJar = useAssets((state) => state.chooseJar)
  const load = useAssets((state) => state.load)
  if (status === 'ready') return null
  if (status === 'loading' || status === 'idle') {
    return (
      <div className="asset-status-notice loading">
        <LoaderCircle size={17} className="spin" />
        <div><strong>正在读取本机官方 Minecraft 贴图</strong><span>只读取你电脑上的客户端 jar，不联网、不伪造物品图标。</span></div>
      </div>
    )
  }
  return (
    <div className="asset-status-notice missing" role="status">
      <AlertCircle size={18} />
      <div>
        <strong>没有找到可用的 Minecraft 原版材质</strong>
        <span>{info?.error || '请选择官方客户端 jar 后，物品图标会显示真实原版贴图。'}</span>
      </div>
      <div className="asset-status-actions">
        <button type="button" className="btn btn-ghost btn-small" onClick={() => void load(version)}><RefreshCw size={14} />自动查找</button>
        <button type="button" className="btn btn-primary btn-small" onClick={() => void chooseJar(version)}><ImageIcon size={14} />选择客户端 jar</button>
      </div>
    </div>
  )
}
