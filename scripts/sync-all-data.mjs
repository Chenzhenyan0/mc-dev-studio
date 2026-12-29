/**
 * Maintainer-only full data sync. Requires network.
 * - Reads every Java release from 1.13 through the latest release in the official Mojang manifest.
 * - Range-extracts each client jar's version.json for data/resource pack formats and Java version.
 * - Reads per-version item registries from PrismarineJS/minecraft-data (item existence / stack size),
 *   and exact item-model names from official jars for 1.21.4+.
 * - Chinese labels come from Mojang's latest zh_cn language resource where available.
 *
 * Output: src/shared/minecraft/versions.json and src/shared/minecraft/catalog.json
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { inflateRawSync } from 'node:zlib'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const OUT_VERSIONS = resolve(ROOT, 'src/shared/minecraft/versions.json')
const OUT_CATALOG = resolve(ROOT, 'src/shared/minecraft/catalog.json')
const CACHE = resolve(ROOT, '.research')
mkdirSync(CACHE, { recursive: true })

const sleep = (ms) => new Promise((resolveSleep) => setTimeout(resolveSleep, ms))

async function text(url, options = {}) {
  let last
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(60000), ...options })
      if (!response.ok) throw new Error(`${response.status} ${url}`)
      return await response.text()
    } catch (error) {
      last = error
      await sleep(400 * attempt)
    }
  }
  throw last
}

async function bufferRange(url, start, end) {
  let last
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      const response = await fetch(url, { headers: { Range: `bytes=${start}-${end}` }, signal: AbortSignal.timeout(60000) })
      if (response.status !== 206) throw new Error(`range ${response.status} ${url}`)
      return Buffer.from(await response.arrayBuffer())
    } catch (error) {
      last = error
      await sleep(400 * attempt)
    }
  }
  throw last
}

function parseSemver(id) {
  const match = /^(\d+)\.(\d+)(?:\.(\d+))?$/.exec(id)
  return match ? [Number(match[1]), Number(match[2]), Number(match[3] ?? 0)] : null
}

function compareSemver(a, b) {
  const aa = parseSemver(a)
  const bb = parseSemver(b)
  if (!aa || !bb) return 0
  return aa[0] - bb[0] || aa[1] - bb[1] || aa[2] - bb[2]
}

async function clientVersionJson(url, size) {
  const tailLength = Math.min(size, 8 * 1024 * 1024)
  const tailStart = size - tailLength
  const tail = await bufferRange(url, tailStart, size - 1)
  let eocd = -1
  for (let i = tail.length - 22; i >= 0; i--) {
    if (tail.readUInt32LE(i) === 0x06054b50) { eocd = i; break }
  }
  if (eocd < 0) throw new Error('ZIP EOCD not found')
  const cdOffset = tail.readUInt32LE(eocd + 16)
  if (cdOffset < tailStart) throw new Error('ZIP central directory is outside range window')
  let p = cdOffset - tailStart
  const itemDefinitions = []
  let versionEntry = null
  while (p + 46 <= tail.length && tail.readUInt32LE(p) === 0x02014b50) {
    const method = tail.readUInt16LE(p + 10)
    const compressedSize = tail.readUInt32LE(p + 20)
    const uncompressedSize = tail.readUInt32LE(p + 24)
    const nameLength = tail.readUInt16LE(p + 28)
    const extraLength = tail.readUInt16LE(p + 30)
    const commentLength = tail.readUInt16LE(p + 32)
    const localOffset = tail.readUInt32LE(p + 42)
    const name = tail.subarray(p + 46, p + 46 + nameLength).toString('utf8')
    if (name === 'version.json') versionEntry = { method, compressedSize, uncompressedSize, localOffset }
    if (/^assets\/minecraft\/items\/[a-z0-9_./-]+\.json$/.test(name)) {
      itemDefinitions.push(name.slice('assets/minecraft/items/'.length, -'.json'.length))
    }
    p += 46 + nameLength + extraLength + commentLength
  }
  if (!versionEntry) return { version: null, itemDefinitions }
  const local = await bufferRange(url, versionEntry.localOffset, versionEntry.localOffset + 29)
  if (local.readUInt32LE(0) !== 0x04034b50) throw new Error('Bad ZIP local header')
  const dataStart = versionEntry.localOffset + 30 + local.readUInt16LE(26) + local.readUInt16LE(28)
  const raw = await bufferRange(url, dataStart, dataStart + versionEntry.compressedSize - 1)
  const data = versionEntry.method === 8 ? inflateRawSync(raw) : raw
  if (data.length !== versionEntry.uncompressedSize) throw new Error('version.json size mismatch')
  return { version: JSON.parse(data.toString('utf8')), itemDefinitions }
}

function packPair(value) {
  if (typeof value.data === 'number') return { data: { major: value.data, minor: 0 }, resource: { major: value.resource, minor: 0 } }
  return {
    data: { major: value.data_major, minor: value.data_minor ?? 0 },
    resource: { major: value.resource_major, minor: value.resource_minor ?? 0 }
  }
}

async function pool(items, limit, worker) {
  const results = new Array(items.length)
  let next = 0
  async function run() {
    while (true) {
      const index = next++
      if (index >= items.length) return
      results[index] = await worker(items[index], index)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => run()))
  return results
}

const manifest = JSON.parse(await text('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json'))
const summaryList = JSON.parse(await text('https://raw.githubusercontent.com/misode/mcmeta/summary/versions/data.min.json'))
const summaryById = new Map(summaryList.map((entry) => [entry.id, entry]))
// mcmeta summary starts at 1.14; 1.13 is the first data-pack release and is manually pinned from the Wiki table.
const earlyFallback = {
  '1.13': { dataVersion: 1519, data: 4, resource: 4 },
  '1.13.1': { dataVersion: 1521, data: 4, resource: 4 },
  '1.13.2': { dataVersion: 1631, data: 4, resource: 4 }
}
const releases = manifest.versions
  .filter((entry) => entry.type === 'release' && (() => { const p = parseSemver(entry.id); return p && (p[0] > 1 || (p[0] === 1 && p[1] >= 13)) })())
  .sort((a, b) => new Date(a.releaseTime) - new Date(b.releaseTime))
console.log('Official releases to sync:', releases.length, releases[0].id, '...', releases.at(-1).id)

const versionData = await pool(releases, 4, async (release, index) => {
  const meta = JSON.parse(await text(release.url))
  const jar = meta.downloads.client
  const extracted = await clientVersionJson(jar.url, jar.size)
  const summary = summaryById.get(release.id)
  const fallback = earlyFallback[release.id]
  const hasOfficialPackVersion = extracted.version?.pack_version
    && (typeof extracted.version.pack_version.data === 'number' || typeof extracted.version.pack_version.data_major === 'number')
  if (!hasOfficialPackVersion && !summary && !fallback) throw new Error(`No version metadata for ${release.id}`)
  const v = hasOfficialPackVersion ? extracted.version : (summary ? {
    world_version: summary.data_version,
    pack_version: {
      resource_major: summary.resource_pack_version,
      resource_minor: summary.resource_pack_version_minor ?? 0,
      data_major: summary.data_pack_version,
      data_minor: summary.data_pack_version_minor ?? 0
    }
  } : {
    world_version: fallback.dataVersion,
    pack_version: { resource: fallback.resource, data: fallback.data }
  })
  const packs = packPair(v.pack_version)
  return {
    id: release.id,
    releasedAt: release.releaseTime.slice(0, 10),
    dataVersion: v.world_version,
    javaVersion: meta.javaVersion?.majorVersion ?? 8,
    pack: packs.data,
    resourcePack: packs.resource,
    itemDefinitions: extracted.itemDefinitions,
    jarSha1: jar.sha1,
    oldIndex: index
  }
})
console.log('Extracted official version.json for', versionData.length, 'releases')
for (const v of versionData) console.log(v.id, `data=${v.pack.major}.${v.pack.minor}`, `resource=${v.resourcePack.major}.${v.resourcePack.minor}`, `java=${v.javaVersion}`)

// Baseline item data from minecraft-data. It provides exact item registries per game version.
const dataPaths = JSON.parse(await text('https://raw.githubusercontent.com/PrismarineJS/minecraft-data/master/data/dataPaths.json'))
const pcKeys = Object.keys(dataPaths.pc ?? {}).filter((key) => parseSemver(key))
const itemSources = new Map()
for (const v of versionData) {
  const exact = dataPaths.pc[v.id]?.items
  if (exact) { itemSources.set(v.id, exact); continue }
  const lower = pcKeys.filter((key) => compareSemver(key, v.id) <= 0).sort(compareSemver).at(-1)
  const fallback = lower ? dataPaths.pc[lower]?.items : undefined
  itemSources.set(v.id, fallback ?? dataPaths.pc['1.13']?.items)
}
const uniqueItemDirs = [...new Set(itemSources.values())].filter(Boolean)
console.log('Unique minecraft-data item registries:', uniqueItemDirs.length)
const itemRegistries = new Map()
await pool(uniqueItemDirs, 4, async (dir) => {
  const entries = JSON.parse(await text(`https://raw.githubusercontent.com/PrismarineJS/minecraft-data/master/data/${dir}/items.json`))
  const map = new Map()
  for (const entry of entries) {
    if (typeof entry.name !== 'string' || entry.name === 'air' || !/^[a-z0-9_]+$/.test(entry.name)) continue
    map.set(entry.name, {
      displayName: typeof entry.displayName === 'string' ? entry.displayName : entry.name,
      stackSize: Number.isInteger(entry.stackSize) && entry.stackSize > 0 ? entry.stackSize : 64
    })
  }
  itemRegistries.set(dir, map)
})

// Latest official zh_cn labels, used only for display names.
let zhLang = {}
try {
  const latestRelease = manifest.versions.find((entry) => entry.id === releases.at(-1).id)
  const latestMeta = JSON.parse(await text(latestRelease.url))
  const assetsIndex = JSON.parse(await text(latestMeta.assetIndex.url))
  const object = assetsIndex.objects['minecraft/lang/zh_cn.json']
  if (object) zhLang = JSON.parse(await text(`https://resources.download.minecraft.net/${object.hash.slice(0, 2)}/${object.hash}`))
} catch (error) {
  console.warn('Could not download latest zh_cn language; falling back to English display names:', error.message)
}

const oldCatalog = JSON.parse(readFileSync(OUT_CATALOG, 'utf8'))
const oldLabels = new Map(Object.entries(oldCatalog.items).map(([name, row]) => [name, row[0]]))
const itemNames = new Set()
for (const v of versionData) {
  const source = itemSources.get(v.id)
  if (source) for (const name of itemRegistries.get(source)?.keys() ?? []) itemNames.add(name)
  for (const name of v.itemDefinitions) itemNames.add(name)
}
const items = {}
const preferredLastStack = new Map(Object.entries(oldCatalog.items).map(([name, row]) => [name, row[1].at(-1) || 0]))
for (const name of [...itemNames].sort()) {
  const label = oldLabels.get(name)
    ?? zhLang[`item.minecraft.${name}`]
    ?? zhLang[`block.minecraft.${name}`]
    ?? ''
  const column = []
  for (const v of versionData) {
    const source = itemSources.get(v.id)
    const registry = source ? itemRegistries.get(source) : null
    const exists = v.itemDefinitions.length > 0 ? v.itemDefinitions.includes(name) : Boolean(registry?.has(name))
    if (!exists) { column.push(0); continue }
    const stack = registry?.get(name)?.stackSize ?? preferredLastStack.get(name) ?? 64
    column.push(stack)
  }
  const display = label || itemRegistries.get([...new Set(itemSources.values())].find(Boolean))?.get(name)?.displayName || name
  items[name] = [display, column]
}

// Derive format families by release index, and declare those rules in the version file for auditability.
const idIndex = new Map(versionData.map((version, index) => [version.id, index]))
const atOrAfter = (version, threshold) => (idIndex.get(version) ?? -1) >= (idIndex.get(threshold) ?? Number.MAX_SAFE_INTEGER)
const profiles = versionData.map((version) => ({
  id: version.id,
  releasedAt: version.releasedAt,
  dataVersion: version.dataVersion,
  javaVersion: version.javaVersion,
  pack: version.pack,
  resourcePack: version.resourcePack,
  packMetaStyle: version.pack.major >= 88 ? 'range' : 'pack_format',
  ingredientStyle: atOrAfter(version.id, '1.21.2') ? 'string-v1' : 'object-v1',
  resultStyle: atOrAfter(version.id, '1.20.5') ? 'id-v1' : 'item-v1',
  recipeDir: atOrAfter(version.id, '1.21') ? 'recipe' : 'recipes',
  supportsCategory: atOrAfter(version.id, '1.19.3'),
  supportsShowNotification: atOrAfter(version.id, '1.19.4'),
  itemDefinitionStyle: atOrAfter(version.id, '1.21.4') ? 'items-v1' : 'models-v1',
  oldIndex: version.oldIndex,
  jarSha1: version.jarSha1,
  packSource: ['1.13', '1.13.1', '1.13.2'].includes(version.id) ? 'pinned-wiki' : (version.id >= '1.14' && version.id <= '1.16.5' ? 'mcmeta-summary' : 'official-client')
}))
const versionOut = {
  source: {
    kind: 'official-client-version-json+community-item-registry',
    provider: 'Mojang piston-meta / piston-data; PrismarineJS/minecraft-data (item registry only)',
    verifiedAt: new Date().toISOString().slice(0, 10),
    method: 'Range-extracted version.json from every official client jar from 1.13 through the latest release; item existence checked against minecraft-data and official item definitions for 1.21.4+.'
  },
  defaultVersion: releases.find((release) => release.id === '1.21.11')?.id ?? releases.at(-1).id,
  releases: profiles
}
const catalogOut = {
  source: {
    name: 'Mojang official client jars + PrismarineJS/minecraft-data item registries',
    retrievedAt: new Date().toISOString(),
    note: 'Item display names use latest official zh_cn where available and English fallbacks for removed/new items. Item existence and stack limits are offline references; custom/modded IDs remain text-only.'
  },
  items
}
writeFileSync(OUT_VERSIONS, JSON.stringify(versionOut, null, 2) + '\n')
writeFileSync(OUT_CATALOG, JSON.stringify(catalogOut) + '\n')
console.log('Wrote versions', profiles.length, 'items', Object.keys(items).length, 'columns', Object.values(items)[0]?.[1].length)
console.log('Default version', versionOut.defaultVersion)
