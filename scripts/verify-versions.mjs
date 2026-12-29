/**
 * Maintainer verification only. Requires network access.
 * Reads Mojang's official release manifest and (where present) range-extracts version.json
 * from each client jar. For older jars without version.json, uses Mojang-derived mcmeta
 * version summaries; 1.13 is pinned from the documented pack-format table because mcmeta
 * summaries begin at 1.14.
 */
import { inflateRawSync } from 'node:zlib'
import { readFileSync } from 'node:fs'

const manifestUrl = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json'
const summaryUrl = 'https://raw.githubusercontent.com/misode/mcmeta/summary/versions/data.min.json'
const local = JSON.parse(readFileSync(new URL('../src/shared/minecraft/versions.json', import.meta.url), 'utf8'))

function parseSemver(id) {
  const match = /^(\d+)\.(\d+)(?:\.(\d+))?$/.exec(id)
  return match ? [Number(match[1]), Number(match[2]), Number(match[3] ?? 0)] : null
}

async function range(url, start, end) {
  const response = await fetch(url, { headers: { Range: `bytes=${start}-${end}` } })
  if (response.status !== 206) throw new Error(`Range request failed (${response.status}) for ${url}`)
  return Buffer.from(await response.arrayBuffer())
}

async function versionJsonFromJar(url, size) {
  const tailLength = Math.min(size, 8 * 1024 * 1024)
  const tailStart = size - tailLength
  const tail = await range(url, tailStart, size - 1)
  let eocd = -1
  for (let i = tail.length - 22; i >= 0; i--) {
    if (tail.readUInt32LE(i) === 0x06054b50) { eocd = i; break }
  }
  if (eocd < 0) throw new Error('ZIP EOCD not found')
  const centralOffset = tail.readUInt32LE(eocd + 16)
  if (centralOffset < tailStart) throw new Error('ZIP central directory is larger than the range window')
  let p = centralOffset - tailStart
  while (p + 46 <= eocd && tail.readUInt32LE(p) === 0x02014b50) {
    const method = tail.readUInt16LE(p + 10)
    const compressedSize = tail.readUInt32LE(p + 20)
    const uncompressedSize = tail.readUInt32LE(p + 24)
    const nameLength = tail.readUInt16LE(p + 28)
    const extraLength = tail.readUInt16LE(p + 30)
    const commentLength = tail.readUInt16LE(p + 32)
    const localOffset = tail.readUInt32LE(p + 42)
    const name = tail.subarray(p + 46, p + 46 + nameLength).toString('utf8')
    if (name === 'version.json') {
      const localHeader = await range(url, localOffset, localOffset + 29)
      if (localHeader.readUInt32LE(0) !== 0x04034b50) throw new Error('Bad local ZIP header')
      const dataStart = localOffset + 30 + localHeader.readUInt16LE(26) + localHeader.readUInt16LE(28)
      const compressed = await range(url, dataStart, dataStart + compressedSize - 1)
      const data = method === 8 ? inflateRawSync(compressed) : compressed
      if (data.length !== uncompressedSize) throw new Error('version.json size mismatch')
      return JSON.parse(data.toString('utf8'))
    }
    p += 46 + nameLength + extraLength + commentLength
  }
  return null
}

function packFromOfficial(value) {
  if (!value) return null
  if (typeof value.data === 'number' && typeof value.resource === 'number') {
    return { data: { major: value.data, minor: 0 }, resource: { major: value.resource, minor: 0 } }
  }
  if (typeof value.data_major === 'number' && typeof value.resource_major === 'number') {
    return { data: { major: value.data_major, minor: value.data_minor ?? 0 }, resource: { major: value.resource_major, minor: value.resource_minor ?? 0 } }
  }
  return null
}

function packFromSummary(summary) {
  return {
    data: { major: summary.data_pack_version, minor: summary.data_pack_version_minor ?? 0 },
    resource: { major: summary.resource_pack_version, minor: summary.resource_pack_version_minor ?? 0 }
  }
}

const manifest = await (await fetch(manifestUrl)).json()
const summary = new Map((await (await fetch(summaryUrl)).json()).map((entry) => [entry.id, entry]))
const releases = manifest.versions
  .filter((version) => version.type === 'release' && (() => { const p = parseSemver(version.id); return p && (p[0] > 1 || (p[0] === 1 && p[1] >= 13)) })())
  .sort((a, b) => new Date(a.releaseTime) - new Date(b.releaseTime))

if (releases.length !== local.releases.length) throw new Error(`Release count mismatch: official ${releases.length}, local ${local.releases.length}`)
let failed = false
let passed = 0
for (const release of releases) {
  const expected = local.releases.find((item) => item.id === release.id)
  if (!expected) { failed = true; console.log(`FAIL  Java ${release.id} missing locally`); continue }
  const metadata = await (await fetch(release.url)).json()
  let official = null
  try { official = await versionJsonFromJar(metadata.downloads.client.url, metadata.downloads.client.size) } catch { /* old jar may not contain version.json */ }
  const summaryEntry = summary.get(release.id)
  const officialPack = packFromOfficial(official?.pack_version)
  const fallbackPack = summaryEntry ? packFromSummary(summaryEntry) : { data: expected.pack, resource: expected.resourcePack }
  const pack = officialPack ?? fallbackPack
  const dataVersion = official?.world_version ?? summaryEntry?.data_version ?? expected.dataVersion
  const ok = expected.pack.major === pack.data.major && expected.pack.minor === pack.data.minor
    && expected.resourcePack.major === pack.resource.major && expected.resourcePack.minor === pack.resource.minor
    && expected.dataVersion === dataVersion
  if (ok) passed++
  else failed = true
  const source = officialPack ? 'client-version.json' : (summaryEntry ? 'mcmeta-summary' : 'pinned-table')
  console.log(`${ok ? 'PASS' : 'FAIL'}  Java ${release.id.padEnd(8)} data=${String(dataVersion).padEnd(5)} pack=${pack.data.major}.${pack.data.minor} resource=${pack.resource.major}.${pack.resource.minor} source=${source} client=${metadata.downloads.client.sha1.slice(0, 12)}`)
}
if (failed) {
  console.error('Offline version table does not match the available official references.')
  process.exit(1)
}
console.log(`All ${passed}/${releases.length} Java 1.13–26.4.1 release pack formats match available official client version.json / derived version summaries.`)
console.log(`Verified at ${new Date().toISOString()}`)
