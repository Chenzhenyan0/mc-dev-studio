import versionHub from './versions.json'

export interface VersionProfile {
  id: string
  releasedAt: string
  dataVersion: number
  javaVersion: number
  pack: { major: number; minor: number }
  resourcePack: { major: number; minor: number }
  packMetaStyle: 'pack_format' | 'range'
  ingredientStyle: 'object-v1' | 'string-v1'
  resultStyle: 'item-v1' | 'id-v1'
  recipeDir: 'recipes' | 'recipe'
  supportsCategory: boolean
  supportsShowNotification: boolean
  itemDefinitionStyle: 'models-v1' | 'items-v1'
  oldIndex: number
  jarSha1?: string
  packSource?: 'official-client' | 'mcmeta-summary' | 'pinned-wiki'
}

interface VersionHub {
  source: {
    kind: string
    provider: string
    verifiedAt: string
    method: string
  }
  defaultVersion: string
  releases: VersionProfile[]
}

const hub = versionHub as VersionHub

export const VERSION_SOURCE = hub.source
export const VERSIONS: VersionProfile[] = hub.releases
export const DEFAULT_VERSION: string = hub.defaultVersion

export function getVersion(id: string): VersionProfile | undefined {
  return VERSIONS.find((item) => item.id === id)
}

export function requireVersion(id: string): VersionProfile {
  const profile = getVersion(id)
  if (!profile) throw new Error(`不支持的 Java 版版本：${id || '（空）'}`)
  return profile
}

/** 界面显示的数据包格式：旧版本显示整数，1.21.9+ 显示“主版本.次版本”。 */
export function packFormatLabel(profile: VersionProfile): string {
  if (profile.pack.minor === 0 && profile.packMetaStyle === 'pack_format') return String(profile.pack.major)
  return `${profile.pack.major}.${profile.pack.minor}`
}

export function packFormatLabelOf(version: string): string {
  const profile = getVersion(version)
  return profile ? packFormatLabel(profile) : '未知'
}

export function versionLabel(profile: VersionProfile): string {
  return `${profile.id} · 数据包 ${packFormatLabel(profile)}`
}

export function tupleKey(major: number, minor = 0): number {
  return major * 1000 + minor
}

export function profileVersionTuple(profile: VersionProfile): [number, number] {
  return [profile.pack.major, profile.pack.minor]
}

export function sameMajorMinor(id: string): string {
  const profile = getVersion(id)
  if (!profile) return id
  const parts = profile.id.split('.')
  return `${parts[0]}.${parts[1]}`
}

export function groupedVersions(reverse = true): Array<{ label: string; versions: VersionProfile[] }> {
  const groups = new Map<string, VersionProfile[]>()
  for (const profile of VERSIONS) {
    const key = profile.id.startsWith('26.') ? '26.x' : profile.id.split('.').slice(0, 2).join('.')
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(profile)
  }
  const result = [...groups.entries()].map(([label, versions]) => ({ label, versions: [...versions].sort((a, b) => b.releasedAt.localeCompare(a.releasedAt)) }))
  if (reverse) result.sort((a, b) => compareGroupLabels(b.label, a.label))
  else result.sort((a, b) => compareGroupLabels(a.label, b.label))
  return result
}

function compareGroupLabels(a: string, b: string): number {
  const pa = a === '26.x' ? [26, 0, 0] : a.split('.').map(Number)
  const pb = b === '26.x' ? [26, 0, 0] : b.split('.').map(Number)
  return (pa[0] || 0) - (pb[0] || 0) || (pa[1] || 0) - (pb[1] || 0)
}
