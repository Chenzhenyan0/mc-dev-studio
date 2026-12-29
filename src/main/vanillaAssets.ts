import { readFile, readdir, stat, writeFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, extname, join } from 'node:path'
import { fromBuffer } from 'yauzl'
import { parseItemId } from '../shared/minecraft/items'
import type { VanillaAssetInfo } from '../shared/ipc'

export interface TextureBufferResult {
  texturePath: string
  buffer: Buffer
  width: number
  height: number
}

const MAX_TEXTURE_BYTES = 8 * 1024 * 1024
const MAX_TEXTURES = 12000
const TRANSPARENT_PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/l8h6WQAAAABJRU5ErkJggg==', 'base64')

const BLOCK_ALIASES: Record<string, string> = {
  grass_block: 'grass_block_side',
  mycelium: 'mycelium_side',
  podzol: 'podzol_side',
  dirt_path: 'dirt_path_top',
  farmland: 'farmland',
  frost_at: 'frosted_ice',
  short_grass: 'short_grass',
  tall_grass: 'tall_grass_top',
  sugar_cane: 'sugar_cane',
  cobweb: 'cobweb',
  sea_lantern: 'sea_lantern',
  magma_block: 'magma',
  slime_block: 'slime_block',
  honey_block: 'honey_block_side'
}

export function pngDimensions(buffer: Buffer): { width: number; height: number } | null {
  if (buffer.length < 24) return null
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  if (!buffer.subarray(0, 8).equals(signature)) return null
  if (buffer.toString('ascii', 12, 16) !== 'IHDR') return null
  const width = buffer.readUInt32BE(16)
  const height = buffer.readUInt32BE(20)
  if (width <= 0 || height <= 0) return null
  return { width, height }
}

interface JarCache {
  jarPath: string
  assetVersion: string
  textures: Map<string, Buffer>
  models: Map<string, Record<string, unknown>>
  info: VanillaAssetInfo
}

function parseNumericVersion(value: string): number[] | null {
  const match = /^(\d+)\.(\d+)(?:\.(\d+))?$/.exec(value)
  return match ? [Number(match[1]), Number(match[2]), Number(match[3] ?? 0)] : null
}

function versionDistance(requested: string, actual: string): number {
  const a = parseNumericVersion(requested)
  const b = parseNumericVersion(actual)
  if (!a || !b) return Number.POSITIVE_INFINITY
  if (a[0] !== b[0]) return Math.abs(a[0] - b[0]) * 1_000_000
  if (a[1] !== b[1]) return Math.abs(a[1] - b[1]) * 1000
  return Math.abs(a[2] - b[2])
}

function extractZipEntries(buffer: Buffer, keep: (name: string, size: number) => boolean): Promise<Map<string, Buffer>> {
  return new Promise<Map<string, Buffer>>((resolvePromise, reject) => {
    fromBuffer(buffer, { lazyEntries: true }, (error, zip) => {
      if (error || !zip) {
        reject(new Error('无法读取所选客户端 jar，文件可能不是有效的 Minecraft 客户端。'))
        return
      }
      const out = new Map<string, Buffer>()
      let settled = false
      const fail = (reason: Error) => {
        if (settled) return
        settled = true
        try { zip.close() } catch { /* already closed */ }
        reject(reason)
      }
      zip.on('entry', (entry) => {
        if (settled) return
        if (!keep(entry.fileName, entry.uncompressedSize)) {
          zip.readEntry()
          return
        }
        zip.openReadStream(entry, (streamError, stream) => {
          if (streamError || !stream) {
            fail(new Error(`读取客户端资源失败：${entry.fileName}`))
            return
          }
          const chunks: Buffer[] = []
          let size = 0
          stream.on('data', (chunk: Buffer) => {
            size += chunk.length
            if (size > MAX_TEXTURE_BYTES) {
              stream.destroy()
              fail(new Error(`客户端资源条目过大：${entry.fileName}`))
              return
            }
            chunks.push(chunk)
          })
          stream.on('error', () => fail(new Error(`读取客户端资源失败：${entry.fileName}`)))
          stream.on('end', () => {
            if (settled) return
            if (out.size >= MAX_TEXTURES) {
              fail(new Error('客户端素材条目数量超过上限，无法加载。'))
              return
            }
            out.set(entry.fileName, Buffer.concat(chunks, size))
            zip.readEntry()
          })
        })
      })
      zip.on('error', (zipError) => fail(new Error(`客户端 jar 读取失败：${zipError.message}`)))
      zip.on('end', () => {
        if (settled) return
        settled = true
        resolvePromise(out)
      })
      zip.readEntry()
    })
  })
}

export class VanillaAssetService {
  private readonly userData: string
  private preferredJar: string | null = null
  private cache: JarCache | null = null

  constructor(userData: string) {
    this.userData = userData
  }

  private settingsPath(): string {
    return join(this.userData, 'studio-settings.json')
  }

  private async readPreferredJar(): Promise<string | null> {
    if (this.preferredJar) return this.preferredJar
    try {
      const text = await readFile(this.settingsPath(), 'utf8')
      const parsed = JSON.parse(text) as { vanillaJar?: unknown }
      if (typeof parsed.vanillaJar === 'string' && parsed.vanillaJar) {
        this.preferredJar = parsed.vanillaJar
        return this.preferredJar
      }
    } catch { /* no saved setting */ }
    return null
  }

  private async savePreferredJar(jarPath: string): Promise<void> {
    this.preferredJar = jarPath
    await mkdir(this.userData, { recursive: true })
    await writeFile(this.settingsPath(), JSON.stringify({ vanillaJar: jarPath }, null, 2) + '\n', 'utf8')
  }

  private candidateMinecraftDirs(): string[] {
    const list = [
      process.env.MC_STUDIO_MINECRAFT_DIR,
      process.env.APPDATA ? join(process.env.APPDATA, '.minecraft') : undefined,
      join(homedir(), 'AppData', 'Roaming', '.minecraft'),
      join(homedir(), '.minecraft'),
      'C:\\mc\\.minecraft'
    ]
    return [...new Set(list.filter((item): item is string => Boolean(item)))]
  }

  private async installedVersionJars(minecraftDir: string): Promise<Array<{ version: string; jar: string }>> {
    const versionsDir = join(minecraftDir, 'versions')
    let entries
    try {
      entries = await readdir(versionsDir, { withFileTypes: true })
    } catch {
      return []
    }
    const result: Array<{ version: string; jar: string }> = []
    for (const entry of entries) {
      if (!entry.isDirectory() || !parseNumericVersion(entry.name)) continue
      const folder = join(versionsDir, entry.name)
      const exact = join(folder, `${entry.name}.jar`)
      if (existsSync(exact)) {
        result.push({ version: entry.name, jar: exact })
        continue
      }
      try {
        const files = await readdir(folder, { withFileTypes: true })
        const jar = files.find((file) => file.isFile() && extname(file.name).toLowerCase() === '.jar')
        if (jar) result.push({ version: entry.name, jar: join(folder, jar.name) })
      } catch { /* skip unreadable version */ }
    }
    return result
  }

  private async locateJar(requestedVersion: string): Promise<{ jar: string; version: string } | null> {
    const preferred = await this.readPreferredJar()
    const candidates = preferred ? [preferred] : this.candidateMinecraftDirs()
    for (const source of candidates) {
      let sourceStat
      try { sourceStat = await stat(source) } catch { continue }
      if (sourceStat.isFile() && extname(source).toLowerCase() === '.jar') {
        return { jar: source, version: basename(source, extname(source)) }
      }
      if (!sourceStat.isDirectory()) continue
      const jars = await this.installedVersionJars(source)
      if (jars.length === 0) continue
      const exact = jars.find((item) => item.version === requestedVersion)
      if (exact) return { jar: exact.jar, version: exact.version }
      jars.sort((a, b) => versionDistance(requestedVersion, a.version) - versionDistance(requestedVersion, b.version))
      return { jar: jars[0].jar, version: jars[0].version }
    }
    return null
  }

  private async loadJar(jarPath: string, requestedVersion: string, assetVersionHint?: string): Promise<VanillaAssetInfo> {
    const buffer = await readFile(jarPath)
    const embedded = await extractZipEntries(buffer, (name, size) => {
      if (size > MAX_TEXTURE_BYTES) return false
      if (name === 'version.json') return true
      if (/^assets\/minecraft\/textures\/(item|block)\/[a-z0-9_./-]+\.png$/i.test(name)) return true
      return /^assets\/minecraft\/(items|models)\/[a-z0-9_./-]+\.json$/i.test(name)
    })
    let assetVersion = assetVersionHint ?? basename(jarPath, extname(jarPath))
    const versionJson = embedded.get('version.json')
    if (versionJson) {
      try {
        const parsed = JSON.parse(versionJson.toString('utf8').replace(/^\uFEFF/, '')) as { id?: unknown; name?: unknown }
        if (typeof parsed.id === 'string') assetVersion = parsed.id
        else if (typeof parsed.name === 'string') assetVersion = parsed.name
      } catch { /* use file name */ }
    }
    const textures = new Map<string, Buffer>()
    const models = new Map<string, Record<string, unknown>>()
    let itemTextures = 0
    let blockTextures = 0
    for (const [path, data] of embedded) {
      if (path.endsWith('.json')) {
        try {
          const parsed = JSON.parse(data.toString('utf8').replace(/^\uFEFF/, '')) as unknown
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) models.set(path, parsed as Record<string, unknown>)
        } catch { /* skip malformed embedded model */ }
        continue
      }
      if (!path.endsWith('.png')) continue
      if (!pngDimensions(data)) continue
      textures.set(path, data)
      if (path.startsWith('assets/minecraft/textures/item/')) itemTextures++
      else if (path.startsWith('assets/minecraft/textures/block/')) blockTextures++
    }
    if (itemTextures === 0 && blockTextures === 0) {
      throw new Error('所选 jar 未包含可用的原版物品/方块贴图，请选择官方客户端 jar。')
    }
    const info: VanillaAssetInfo = {
      available: true,
      requestedVersion,
      assetVersion,
      jarPath,
      itemTextures,
      blockTextures
    }
    this.cache = { jarPath, assetVersion, textures, models, info }
    return info
  }

  async load(requestedVersion: string): Promise<VanillaAssetInfo> {
    if (this.cache && this.cache.info.requestedVersion === requestedVersion && existsSync(this.cache.jarPath)) return this.cache.info
    const located = await this.locateJar(requestedVersion)
    if (!located) {
      this.cache = null
      return {
        available: false,
        requestedVersion,
        error: '未找到 Minecraft 官方客户端 jar。请把客户端安装到常用位置，或手动选择一个官方客户端 jar。'
      }
    }
    try {
      return await this.loadJar(located.jar, requestedVersion, located.version)
    } catch (error) {
      this.cache = null
      return { available: false, requestedVersion, error: error instanceof Error ? error.message : '原版素材加载失败。' }
    }
  }

  async chooseJar(jarPath: string, requestedVersion: string): Promise<VanillaAssetInfo> {
    if (extname(jarPath).toLowerCase() !== '.jar') {
      return { available: false, requestedVersion, error: '请选择 Minecraft 客户端 .jar 文件，而不是文件夹。' }
    }
    try {
      const info = await this.loadJar(jarPath, requestedVersion)
      await this.savePreferredJar(jarPath)
      return info
    } catch (error) {
      return { available: false, requestedVersion, error: error instanceof Error ? error.message : '原版素材加载失败。' }
    }
  }

  private resolveModelTexture(modelRef: string, depth = 0): string | null {
    if (!this.cache || depth > 20) return null
    const normalized = modelRef.includes(':') ? modelRef.split(':') : ['minecraft', modelRef]
    const namespace = normalized[0] || 'minecraft'
    const path = normalized.slice(1).join(':')
    const modelKey = `assets/${namespace}/models/${path}.json`
    const model = this.cache.models.get(modelKey)
    if (!model) return null
    let textures: Record<string, unknown> = {}
    if (typeof model.parent === 'string') {
      const inherited = this.resolveModelTextures(model.parent, depth + 1)
      if (inherited) textures = { ...inherited }
    }
    if (model.textures && typeof model.textures === 'object' && !Array.isArray(model.textures)) {
      textures = { ...textures, ...(model.textures as Record<string, unknown>) }
    }
    return this.textureFromTextures(textures)
  }

  private resolveModelTextures(modelRef: string, depth = 0): Record<string, unknown> | null {
    if (!this.cache || depth > 20) return null
    const normalized = modelRef.includes(':') ? modelRef.split(':') : ['minecraft', modelRef]
    const namespace = normalized[0] || 'minecraft'
    const path = normalized.slice(1).join(':')
    const model = this.cache.models.get(`assets/${namespace}/models/${path}.json`)
    if (!model) return null
    const textures: Record<string, unknown> = {}
    if (typeof model.parent === 'string') {
      const inherited = this.resolveModelTextures(model.parent, depth + 1)
      if (inherited) Object.assign(textures, inherited)
    }
    if (model.textures && typeof model.textures === 'object' && !Array.isArray(model.textures)) {
      Object.assign(textures, model.textures as Record<string, unknown>)
    }
    return textures
  }

  private textureFromTextures(textures: Record<string, unknown>): string | null {
    if (!this.cache) return null
    const priority = ['layer0', 'texture', 'all', 'side', 'front', 'top', 'particle']
    const values = priority.map((key) => textures[key]).filter((value): value is string => typeof value === 'string')
    for (const value of Object.values(textures)) if (typeof value === 'string') values.push(value)
    for (const ref of values) {
      if (!ref.includes(':')) continue
      const [namespace, path] = ref.split(':')
      const key = `assets/${namespace}/textures/${path}.png`
      if (this.cache.textures.has(key)) return key
    }
    return null
  }

  private resolveKey(itemId: string): string | null {
    const parsed = parseItemId(itemId)
    if (!parsed.ok || parsed.namespace !== 'minecraft' || !this.cache) return null
    const itemDefinition = this.cache.models.get(`assets/minecraft/items/${parsed.path}.json`)
    if (itemDefinition && itemDefinition.model && typeof itemDefinition.model === 'object') {
      const findModel = (value: unknown, depth = 0): string | null => {
        if (depth > 8 || !value || typeof value !== 'object') return null
        if (Array.isArray(value)) {
          for (const item of value) {
            const found = findModel(item, depth + 1)
            if (found) return found
          }
          return null
        }
        const object = value as Record<string, unknown>
        if (typeof object.model === 'string') return object.model
        for (const child of Object.values(object)) {
          const found = findModel(child, depth + 1)
          if (found) return found
        }
        return null
      }
      const modelRef = findModel(itemDefinition.model)
      if (modelRef) {
        const resolved = this.resolveModelTexture(modelRef)
        if (resolved) return resolved
      }
    }
    const directModel = this.resolveModelTexture(`minecraft:item/${parsed.path}`)
    if (directModel) return directModel
    const itemKey = `assets/minecraft/textures/item/${parsed.path}.png`
    if (this.cache.textures.has(itemKey)) return itemKey
    const alias = BLOCK_ALIASES[parsed.path] ?? parsed.path
    const blockKey = `assets/minecraft/textures/block/${alias}.png`
    if (this.cache.textures.has(blockKey)) return blockKey
    return null
  }

  textureForItem(itemId: string): TextureBufferResult | null {
    const key = this.resolveKey(itemId)
    if (!key || !this.cache) return null
    const buffer = this.cache.textures.get(key)
    if (!buffer) return null
    const dims = pngDimensions(buffer)
    if (!dims) return null
    return { texturePath: key, buffer, ...dims }
  }

  textureForKey(key: string): TextureBufferResult | null {
    if (!this.cache || !/^assets\/minecraft\/textures\/(item|block)\/[a-z0-9_./-]+\.png$/i.test(key)) return null
    const buffer = this.cache.textures.get(key)
    if (!buffer) return null
    const dims = pngDimensions(buffer)
    if (!dims) return null
    return { texturePath: key, buffer, ...dims }
  }

  currentInfo(): VanillaAssetInfo | null {
    return this.cache?.info ?? null
  }
}

export function registerVanillaTextureProtocol(service: VanillaAssetService): void {
  import('electron').then(({ protocol }) => {
    protocol.handle('studio-texture', async (request) => {
      try {
        const url = new URL(request.url)
        const path = decodeURIComponent(url.pathname).replace(/^\/+/, '')
        if (path.startsWith('item/')) {
          const relative = path.slice('item/'.length).replace(/\.png$/i, '')
          const itemId = relative.includes(':') ? relative : `minecraft:${relative}`
          const found = service.textureForItem(itemId)
          if (!found) return new Response(new Uint8Array(TRANSPARENT_PIXEL), { status: 200, headers: { 'Content-Type': 'image/png' } })
          return new Response(new Uint8Array(found.buffer), {
            status: 200,
            headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' }
          })
        }
        if (path.startsWith('assets/minecraft/textures/')) {
          const found = service.textureForKey(path)
          if (!found) return new Response(new Uint8Array(TRANSPARENT_PIXEL), { status: 200, headers: { 'Content-Type': 'image/png' } })
          return new Response(new Uint8Array(found.buffer), {
            status: 200,
            headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' }
          })
        }
        return new Response('', { status: 404 })
      } catch {
        return new Response('', { status: 400 })
      }
    })
  }).catch(() => undefined)
}
