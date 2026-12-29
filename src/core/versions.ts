import catalog from './catalog.json'

export const versions = catalog.releases
export const latest = versions.at(-1)!.id
export const registry = new Map(Object.entries(catalog.items as unknown as Record<string,[string,number[]]>))
export const shortId = (id:string) => id.replace(/^minecraft:/,'')
export const label = (id:string) => registry.get(shortId(id))?.[0] || id
export function stack(id:string, version:string) {
  return registry.get(shortId(id))?.[1][versions.findIndex(v=>v.id===version)] || 0
}

export function formatOf(version:string) {
  const v = versions.find(x=>x.id===version)
  if (!v) throw new Error(`不支持的版本：${version}`)
  const [major, minor] = v.format.split('.')
  return { major:Number(major), minor: minor===undefined ? undefined : Number(minor) }
}

// 离线物品搜索：按英文 ID 或中文名匹配，只返回该版本存在的物品，最多 limit 条。
export function searchItems(query:string, version:string, limit = 8) {
  const idx = versions.findIndex(v=>v.id===version)
  if (idx < 0) return []
  const q = query.trim().toLowerCase()
  const out:{ id:string, label:string, stack:number }[] = []
  for (const [id, [label, counts]] of registry) {
    const max = counts[idx]
    if (!max) continue
    if (!q || id.includes(q) || label.toLowerCase().includes(q)) {
      out.push({ id:`minecraft:${id}`, label, stack:max })
      if (out.length >= limit) break
    }
  }
  return out
}
