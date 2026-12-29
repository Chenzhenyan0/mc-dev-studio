/**
 * Maintainer verification only. Requires network access.
 * Reads Mojang's official version manifest, range-extracts version.json from every
 * Java 1.21.x client jar, and compares its pack version fields with the offline table.
 */
import { inflateRawSync } from 'node:zlib'
import { readFileSync } from 'node:fs'

const manifestUrl = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json'
const local = JSON.parse(readFileSync(new URL('../src/shared/minecraft/versions.json', import.meta.url), 'utf8'))

async function range(url, start, end) {
  const response = await fetch(url, { headers: { Range: `bytes=${start}-${end}` } })
  if (response.status !== 206) throw new Error(`Range request failed (${response.status}) for ${url}`)
  return Buffer.from(await response.arrayBuffer())
}

async function versionJsonFromJar(url, size) {
  const tailLength = Math.min(size, 4 * 1024 * 1024)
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
  throw new Error('version.json not found in client jar')
}

function packVersionFromOfficial(value) {
  if (typeof value.data === 'number') return { major: value.data, minor: 0 }
  return { major: value.data_major, minor: value.data_minor ?? 0 }
}

function resourceVersionFromOfficial(value) {
  if (typeof value.resource === 'number') return { major: value.resource, minor: 0 }
  return { major: value.resource_major, minor: value.resource_minor ?? 0 }
}

const manifest = await (await fetch(manifestUrl)).json()
const releases = manifest.versions
  .filter((version) => version.type === 'release' && /^1\.21(?:\.\d+)?$/.test(version.id))
  .sort((a, b) => new Date(a.releaseTime) - new Date(b.releaseTime))

if (releases.length !== 12) throw new Error(`Expected 12 Java 1.21.x releases, got ${releases.length}`)
let failed = false
for (const release of releases) {
  const metadata = await (await fetch(release.url)).json()
  const official = await versionJsonFromJar(metadata.downloads.client.url, metadata.downloads.client.size)
  const pack = packVersionFromOfficial(official.pack_version)
  const resource = resourceVersionFromOfficial(official.pack_version)
  const expected = local.releases.find((item) => item.id === release.id)
  const ok = expected
    && expected.pack.major === pack.major && expected.pack.minor === pack.minor
    && expected.resourcePack.major === resource.major && expected.resourcePack.minor === resource.minor
    && expected.dataVersion === official.world_version
  if (!ok) failed = true
  console.log(`${ok ? 'PASS' : 'FAIL'}  Java ${release.id.padEnd(8)} data=${String(official.world_version).padEnd(5)} pack=${pack.major}.${pack.minor} resource=${resource.major}.${resource.minor}  client=${metadata.downloads.client.sha1}`)
}
if (failed) {
  console.error('Offline version table does not match official client jars.')
  process.exit(1)
}
console.log(`All ${releases.length} Java 1.21.x data-pack and resource-pack formats match Mojang's official client version.json.`)
console.log(`Verified at ${new Date().toISOString()}`)
