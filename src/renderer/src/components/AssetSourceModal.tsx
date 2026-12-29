import { AlertCircle, CloudDownload, FolderOpen, HardDrive, LoaderCircle, Server, ShieldCheck, Wifi } from 'lucide-react'
import { useEffect, useState } from 'react'
import { VERSIONS } from '../../../shared/minecraft/versions'
import type { AssetSource } from '../../../shared/ipc'
import { useAssets } from '../assetStore'
import { useStudio } from '../store'
import Modal, { ModalCloseButton } from './Modal'

interface AssetSourceModalProps {
  open: boolean
  version: string
  onClose: () => void
}

const SOURCE_LABEL: Record<AssetSource, string> = { official: '官方源', mirror: '镜像源' }

export default function AssetSourceModal({ open, version, onClose }: AssetSourceModalProps) {
  const status = useAssets((state) => state.status)
  const info = useAssets((state) => state.info)
  const load = useAssets((state) => state.load)
  const chooseJar = useAssets((state) => state.chooseJar)
  const downloadClient = useAssets((state) => state.downloadClient)
  const toast = useStudio((state) => state.toast)
  const [mode, setMode] = useState<'local' | 'online'>('online')
  const [selectedVersion, setSelectedVersion] = useState(version)
  const [source, setSource] = useState<AssetSource>('official')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setSelectedVersion(version)
    setSource(info?.source === 'mirror' ? 'mirror' : 'official')
    setError(null)
    setBusy(false)
  }, [open, version, info?.source])

  async function handleDownload() {
    if (busy) return
    setBusy(true)
    setError(null)
    const result = await downloadClient(selectedVersion, source)
    setBusy(false)
    if (result.ok) {
      const usedSource = result.info?.source === 'official' ? '官方源' : result.info?.source === 'mirror' ? '镜像源' : '本地客户端'
      const fallback = result.info?.fallbackFrom === 'mirror'
      toast('success', `已从${usedSource}下载 Java ${selectedVersion} 客户端`, fallback ? '镜像源不可用，已自动回退官方源；原版贴图素材已切换。' : '原版贴图素材已切换，可开始资源包编辑。')
      onClose()
    } else {
      setError(result.error ?? '下载 Minecraft 客户端失败。')
    }
  }

  async function handleLocal(action: 'auto' | 'choose') {
    if (busy) return
    setBusy(true)
    setError(null)
    if (action === 'auto') await load(selectedVersion)
    else await chooseJar(selectedVersion)
    const next = useAssets.getState()
    setBusy(false)
    if (next.status === 'ready') {
      toast('success', '已加载本地客户端素材', `Java ${next.info?.assetVersion ?? selectedVersion} 的原版贴图已就绪。`)
      onClose()
    } else {
      setError(next.info?.error ?? '未找到可用的本地客户端 jar。')
    }
  }

  return (
    <Modal open={open} onClose={onClose} labelledBy="asset-source-title" size="md" busy={busy}>
      <div className="modal-head">
        <div>
          <span className="section-kicker">VANILLA ASSET SOURCE</span>
          <h2 id="asset-source-title">获取原版客户端素材</h2>
          <p>原版物品图标来自 Minecraft 官方客户端 jar。可以读取本机安装，也可以从官方源或镜像源下载。</p>
        </div>
        <ModalCloseButton onClick={onClose} disabled={busy} />
      </div>

      <div className="asset-source-body">
        <div className="asset-source-tabs" role="tablist" aria-label="素材来源方式">
          <button type="button" role="tab" aria-selected={mode === 'local'} className={mode === 'local' ? 'active' : ''} onClick={() => setMode('local')} disabled={busy}><HardDrive size={15} />本地客户端</button>
          <button type="button" role="tab" aria-selected={mode === 'online'} className={mode === 'online' ? 'active' : ''} onClick={() => setMode('online')} disabled={busy}><CloudDownload size={15} />在线获取</button>
        </div>

        <div className="asset-version-row">
          <label htmlFor="asset-version-select">目标 Java 版本</label>
          <select id="asset-version-select" value={selectedVersion} onChange={(event) => setSelectedVersion(event.target.value)} disabled={busy}>
            {VERSIONS.map((item) => <option key={item.id} value={item.id}>Java {item.id} · 数据包格式 {item.pack.major}{item.pack.minor ? `.${item.pack.minor}` : ''}</option>)}
          </select>
        </div>

        {mode === 'local' ? (
          <div className="asset-local-panel">
            <div className="asset-local-copy"><strong>读取本机安装的官方客户端</strong><span>先尝试自动查找 <code>.minecraft/versions</code>，也可以手动选择具体的客户端 jar。不会上传或修改本机文件。</span></div>
            <div className="asset-local-actions">
              <button type="button" className="btn btn-ghost" onClick={() => void handleLocal('auto')} disabled={busy}><Wifi size={16} />自动查找</button>
              <button type="button" className="btn btn-primary" onClick={() => void handleLocal('choose')} disabled={busy}><FolderOpen size={16} />选择客户端 jar</button>
            </div>
          </div>
        ) : (
          <div className="asset-online-panel">
            <div className="source-choice-grid">
              <button type="button" className={`source-choice ${source === 'official' ? 'active' : ''}`} onClick={() => setSource('official')} disabled={busy} aria-pressed={source === 'official'}>
                <span className="source-choice-icon official"><Server size={20} /></span>
                <span className="source-choice-text"><strong>官方源</strong><small>Mojang Piston 官方清单与客户端下载，速度取决于网络</small></span>
              </button>
              <button type="button" className={`source-choice ${source === 'mirror' ? 'active' : ''}`} onClick={() => setSource('mirror')} disabled={busy} aria-pressed={source === 'mirror'}>
                <span className="source-choice-icon mirror"><CloudDownload size={20} /></span>
                <span className="source-choice-text"><strong>镜像源</strong><small>BMCLAPI 镜像下载，国内网络通常更快</small></span>
              </button>
            </div>
            <div className="asset-download-note"><ShieldCheck size={16} /><span><strong>下载前确认：</strong>将从 <b>{SOURCE_LABEL[source]}</b> 下载 Java {selectedVersion} 客户端 jar；下载完成后会校验 SHA-1 并切换当前原版素材源。</span></div>
            <button type="button" className="btn btn-primary asset-download-btn" onClick={() => void handleDownload()} disabled={busy}>
              {busy ? <LoaderCircle size={16} className="spin" /> : <CloudDownload size={16} />}
              {busy ? '正在下载并校验…' : `确认从${SOURCE_LABEL[source]}下载`}
            </button>
          </div>
        )}

        {status === 'ready' && info?.assetVersion && (
          <div className="asset-current-source"><span className="asset-current-dot" />当前已加载 Java {info.assetVersion} · {info.source === 'official' ? '官方源' : info.source === 'mirror' ? '镜像源' : '本地客户端'}</div>
        )}
        {error && <div className="modal-error" role="alert"><AlertCircle size={17} /><div><strong>素材获取失败</strong><span>{error}</span></div></div>}
      </div>

      <div className="modal-foot plain">
        <span className="modal-foot-note">下载的客户端 jar 只保存在本机应用数据目录，用于读取原版贴图。</span>
        <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>取消</button>
      </div>
    </Modal>
  )
}
