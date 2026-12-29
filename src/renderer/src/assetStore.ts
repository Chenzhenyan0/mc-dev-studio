import { create } from 'zustand'
import type { AssetSource, VanillaAssetInfo } from '../../shared/ipc'

interface AssetState {
  status: 'idle' | 'loading' | 'downloading' | 'ready' | 'missing'
  requestedVersion: string
  info: VanillaAssetInfo | null
  load: (version: string) => Promise<void>
  chooseJar: (version: string) => Promise<void>
  downloadClient: (version: string, source: AssetSource) => Promise<{ ok: boolean; error?: string; info?: VanillaAssetInfo }>
}

export const useAssets = create<AssetState>()((set, get) => ({
  status: 'idle',
  requestedVersion: '',
  info: null,
  load: async (version) => {
    if (!window.studio?.loadVanillaAssets) {
      set({ status: 'missing', requestedVersion: version, info: { available: false, requestedVersion: version, error: '当前不在 Electron 窗口中运行。' } })
      return
    }
    const current = get()
    if (current.requestedVersion === version && (current.status === 'ready' || current.status === 'loading')) return
    set({ status: 'loading', requestedVersion: version, info: current.info })
    try {
      const result = await window.studio.loadVanillaAssets(version)
      if (result.ok && result.available) {
        set({ status: 'ready', requestedVersion: version, info: result })
      } else {
        set({ status: 'missing', requestedVersion: version, info: result.ok ? result : { available: false, requestedVersion: version, error: result.error } })
      }
    } catch (error) {
      set({ status: 'missing', requestedVersion: version, info: { available: false, requestedVersion: version, error: error instanceof Error ? error.message : '原版素材加载失败。' } })
    }
  },
  chooseJar: async (version) => {
    if (!window.studio?.chooseVanillaJar) return
    set({ status: 'loading', requestedVersion: version })
    try {
      const result = await window.studio.chooseVanillaJar(version)
      if (result.ok && result.available) set({ status: 'ready', requestedVersion: version, info: result })
      else if (!result.ok && result.canceled) set((state) => ({ status: state.info?.available ? 'ready' : 'missing' }))
      else set({ status: 'missing', requestedVersion: version, info: result.ok ? result : { available: false, requestedVersion: version, error: result.error } })
    } catch (error) {
      set({ status: 'missing', requestedVersion: version, info: { available: false, requestedVersion: version, error: error instanceof Error ? error.message : '原版素材加载失败。' } })
    }
  },
  downloadClient: async (version, source) => {
    if (!window.studio?.downloadVanillaClient) return { ok: false, error: '当前不在 Electron 窗口中运行。' }
    set({ status: 'downloading', requestedVersion: version, info: { available: false, requestedVersion: version, error: '正在下载客户端 jar…' } })
    try {
      const result = await window.studio.downloadVanillaClient({ version, source })
      if (result.ok && result.available) {
        set({ status: 'ready', requestedVersion: version, info: result })
        return { ok: true, info: result }
      }
      const error = result.ok ? result.error : result.error
      set({ status: 'missing', requestedVersion: version, info: { available: false, requestedVersion: version, error } })
      return { ok: false, error }
    } catch (error) {
      const message = error instanceof Error ? error.message : '下载 Minecraft 客户端失败。'
      set({ status: 'missing', requestedVersion: version, info: { available: false, requestedVersion: version, error: message } })
      return { ok: false, error: message }
    }
  }
}))

export function vanillaTextureUrl(itemId: string, assetVersion?: string): string | null {
  const match = /^(?:minecraft:)?([a-z0-9_.-]+)$/.exec(itemId)
  if (!match) return null
  return `studio-texture://texture/item/${match[1]}.png?v=${encodeURIComponent(assetVersion ?? '0')}`
}
