import catalog from './catalog.json'
import { getVersion } from './versions'

interface ItemCatalog {
  source: { name: string; retrievedAt: string; note: string }
  items: Record<string, [string, number[]]>
}

const CATALOG = catalog as unknown as ItemCatalog
const ENTRIES = Object.entries(CATALOG.items)

export const NAMESPACE_PATTERN = /^[a-z0-9_.-]+$/
export const PATH_PATTERN = /^[a-z0-9_./-]+$/

export interface ParsedItemId {
  ok: true
  id: string
  namespace: string
  path: string
}

export interface InvalidItemId {
  ok: false
  error: string
}

export type ItemIdParse = ParsedItemId | InvalidItemId

export const ITEM_ID_RULE = '物品 ID 使用小写字母、数字、下划线、点、短横线或斜杠；命名空间与路径用英文冒号分隔，例如 minecraft:diamond。'

export function parseItemId(raw: string): ItemIdParse {
  if (typeof raw !== 'string') return { ok: false, error: `物品 ID 不能为空。${ITEM_ID_RULE}` }
  const value = raw.trim()
  if (!value) return { ok: false, error: `请填写物品 ID。${ITEM_ID_RULE}` }
  if (value.startsWith('#')) {
    return { ok: false, error: '这里只支持单个物品 ID，不支持 # 开头的物品标签。' }
  }
  let namespace = 'minecraft'
  let path = value
  const firstColon = value.indexOf(':')
  if (firstColon >= 0) {
    namespace = value.slice(0, firstColon)
    path = value.slice(firstColon + 1)
    if (path.includes(':')) return { ok: false, error: `物品 ID 中只能出现一个英文冒号。${ITEM_ID_RULE}` }
    if (!namespace) return { ok: false, error: `冒号前需要填写命名空间，例如 minecraft:diamond。` }
  }
  if (namespace.length > 64 || !NAMESPACE_PATTERN.test(namespace)) {
    return { ok: false, error: `命名空间“${namespace}”不符合规则：只能使用小写英文字母、数字、下划线、点或短横线，且不超过 64 个字符。` }
  }
  if (!path || path.length > 256 || !PATH_PATTERN.test(path)) {
    return { ok: false, error: `物品路径“${path || '（空）'}”不符合规则：只能使用小写英文字母、数字、下划线、点、短横线或斜杠。` }
  }
  if (path.startsWith('/') || path.endsWith('/') || path.includes('//') || path.split('/').some((s) => s === '.' || s === '..')) {
    return { ok: false, error: `物品路径“${path}”不能以斜杠开头或结尾，也不能包含连续斜杠、“.”或“..”段。` }
  }
  return { ok: true, id: `${namespace}:${path}`, namespace, path }
}

export interface ItemInfo {
  id: string
  path: string
  label: string
  /** 0 means this version's offline catalog does not know the item. */
  maxStack: number
  vanilla: boolean
  exists: boolean
}

export interface SearchItem {
  id: string
  path: string
  label: string
  maxStack: number
}

const POPULAR_PATHS = [
  'oak_planks', 'stick', 'cobblestone', 'iron_ingot', 'gold_ingot', 'diamond',
  'emerald', 'redstone', 'coal', 'apple', 'wheat', 'copper_ingot',
  'amethyst_shard', 'glass', 'paper', 'leather', 'string', 'gunpowder',
  'slime_ball', 'honeycomb', 'netherite_ingot', 'obsidian', 'ender_pearl', 'blaze_rod'
]

function versionIndex(version: string): number {
  return getVersion(version)?.oldIndex ?? -1
}

export function getVanillaItem(path: string, version: string): SearchItem | null {
  const idx = versionIndex(version)
  if (idx < 0) return null
  const row = CATALOG.items[path]
  if (!row) return null
  const maxStack = row[1][idx] ?? 0
  if (!maxStack) return null
  return { id: `minecraft:${path}`, path, label: row[0], maxStack }
}

export function getItemInfo(raw: string, version: string): ItemInfo {
  const parsed = parseItemId(raw)
  if (!parsed.ok) {
    return { id: raw, path: raw, label: raw || '未选择', maxStack: 0, vanilla: false, exists: false }
  }
  if (parsed.namespace === 'minecraft') {
    const found = getVanillaItem(parsed.path, version)
    if (found) return { ...found, vanilla: true, exists: true }
  }
  return {
    id: parsed.id,
    path: parsed.path,
    label: parsed.path.replace(/_/g, ' '),
    maxStack: 0,
    vanilla: false,
    exists: false
  }
}

export function itemLabel(raw: string, version: string): string {
  return getItemInfo(raw, version).label
}

function scoreItem(item: SearchItem, query: string): number {
  const id = item.path
  const label = item.label.toLowerCase()
  if (!query) return 0
  const plain = query.replace(/^minecraft:/, '')
  if (!plain) return 0
  if (id === plain) return 0
  if (label === plain) return 1
  if (id.startsWith(plain)) return 10 + id.length * 0.01
  if (label.startsWith(plain)) return 20 + id.length * 0.01
  const idPos = id.indexOf(plain)
  if (idPos >= 0) return 40 + idPos + id.length * 0.01
  const labelPos = label.indexOf(plain)
  if (labelPos >= 0) return 60 + labelPos + id.length * 0.01
  return Number.POSITIVE_INFINITY
}

export function popularItems(version: string, limit = 18): SearchItem[] {
  const out: SearchItem[] = []
  for (const path of POPULAR_PATHS) {
    const found = getVanillaItem(path, version)
    if (found) out.push(found)
    if (out.length >= limit) break
  }
  if (out.length >= limit) return out
  const seen = new Set(out.map((item) => item.path))
  const idx = versionIndex(version)
  if (idx < 0) return out
  for (const [path, row] of ENTRIES) {
    if (seen.has(path) || !row[1][idx]) continue
    out.push({ id: `minecraft:${path}`, path, label: row[0], maxStack: row[1][idx] })
    if (out.length >= limit) break
  }
  return out
}

export function searchItems(query: string, version: string, limit = 24): SearchItem[] {
  const idx = versionIndex(version)
  if (idx < 0) return []
  const q = query.trim().toLowerCase()
  if (!q) return popularItems(version, limit)
  const scored: Array<{ item: SearchItem; score: number }> = []
  for (const [path, row] of ENTRIES) {
    const maxStack = row[1][idx]
    if (!maxStack) continue
    const item: SearchItem = { id: `minecraft:${path}`, path, label: row[0], maxStack }
    const score = scoreItem(item, q)
    if (Number.isFinite(score)) scored.push({ item, score })
  }
  scored.sort((a, b) => a.score - b.score || a.item.path.localeCompare(b.item.path))
  return scored.slice(0, limit).map((entry) => entry.item)
}

export function catalogSize(): number {
  return ENTRIES.length
}

export function countItemsForVersion(version: string): number {
  const idx = versionIndex(version)
  if (idx < 0) return 0
  let count = 0
  for (const [, row] of ENTRIES) if (row[1][idx]) count++
  return count
}
