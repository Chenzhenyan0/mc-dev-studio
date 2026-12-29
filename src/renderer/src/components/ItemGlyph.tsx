import { useEffect, useState, type CSSProperties } from 'react'
import { parseItemId } from '../../../shared/minecraft/items'
import { useAssets, vanillaTextureUrl } from '../assetStore'

export default function ItemGlyph({ id, size = 30, className = '' }: { id: string; size?: number; className?: string }) {
  const status = useAssets((state) => state.status)
  const assetVersion = useAssets((state) => state.info?.assetVersion)
  const [failed, setFailed] = useState(false)
  const parsed = parseItemId(id)
  const canUseVanilla = Boolean(parsed.ok && parsed.namespace === 'minecraft')
  const url = canUseVanilla ? vanillaTextureUrl(id, assetVersion) : null
  const style: CSSProperties = { width: size, height: size }
  useEffect(() => setFailed(false), [url, assetVersion])

  return (
    <span className={`item-glyph ${className}`} style={style} data-item-id={id}>
      {status === 'ready' && url && !failed ? (
        <img
          className="item-texture"
          src={url}
          alt=""
          draggable={false}
          loading="lazy"
          onLoad={(event) => { if (event.currentTarget.naturalWidth <= 1) setFailed(true) }}
          onError={() => setFailed(true)}
        />
      ) : status === 'loading' || status === 'idle' ? (
        <span className="item-glyph-loading" aria-hidden="true" />
      ) : (
        <span className="item-glyph-missing" aria-hidden="true" title={canUseVanilla ? '未找到该物品的原版贴图' : '模组物品无原版贴图'}>{canUseVanilla ? '?' : 'M'}</span>
      )}
    </span>
  )
}
