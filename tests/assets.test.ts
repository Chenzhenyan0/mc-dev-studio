import { expect, test } from 'vitest'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createHash } from 'node:crypto'
import JSZip from 'jszip'
import { VanillaAssetService, pngDimensions } from '../src/main/vanillaAssets'

const PNG_1X1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAFgwJ/l8h6WQAAAABJRU5ErkJggg==', 'base64')

async function makeFakeClientJar(): Promise<Buffer> {
  const zip = new JSZip()
  zip.file('version.json', JSON.stringify({ id: '1.21.11', name: '1.21.11' }))
  zip.file('assets/minecraft/textures/item/diamond.png', PNG_1X1)
  zip.file('assets/minecraft/textures/item/apple.png', PNG_1X1)
  zip.file('assets/minecraft/textures/block/oak_planks.png', PNG_1X1)
  zip.file('assets/minecraft/textures/block/grass_block_side.png', PNG_1X1)
  zip.file('assets/minecraft/textures/block/acacia_planks.png', PNG_1X1)
  zip.file('assets/minecraft/items/acacia_button.json', JSON.stringify({ model: { type: 'minecraft:model', model: 'minecraft:block/acacia_button_inventory' } }))
  zip.file('assets/minecraft/models/block/acacia_button_inventory.json', JSON.stringify({ parent: 'minecraft:block/button_inventory', textures: { texture: 'minecraft:block/acacia_planks' } }))
  zip.file('assets/minecraft/textures/item/not-an-image.png', Buffer.from('not png'))
  return zip.generateAsync({ type: 'nodebuffer' })
}

test('原版资源服务从官方客户端 jar 提取真实 PNG 并支持物品/方块回退', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mcstudio-assets-'))
  try {
    const jarPath = join(dir, 'fake-client.jar')
    writeFileSync(jarPath, await makeFakeClientJar())
    const service = new VanillaAssetService(join(dir, 'profile'))
    const info = await service.chooseJar(jarPath, '1.21.11')
    expect(info).toMatchObject({ available: true, assetVersion: '1.21.11', itemTextures: 2, blockTextures: 3 })
    expect(service.textureForItem('minecraft:diamond')?.buffer.equals(PNG_1X1)).toBe(true)
    expect(service.textureForItem('minecraft:oak_planks')?.texturePath).toContain('textures/block/oak_planks.png')
    expect(service.textureForItem('minecraft:grass_block')?.texturePath).toContain('textures/block/grass_block_side.png')
    expect(service.textureForItem('minecraft:acacia_button')?.texturePath).toContain('textures/block/acacia_planks.png')
    expect(service.textureForItem('minecraft:not_here')).toBeNull()
    expect(pngDimensions(PNG_1X1)).toEqual({ width: 1, height: 1 })
    expect(pngDimensions(Buffer.from('invalid'))).toBeNull()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('原版资源服务会从客户端 version.json 读取版本并持久化 jar 路径', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mcstudio-assets-persist-'))
  try {
    const jarPath = join(dir, 'client.jar')
    writeFileSync(jarPath, await makeFakeClientJar())
    const profile = join(dir, 'profile')
    const first = new VanillaAssetService(profile)
    expect((await first.chooseJar(jarPath, '1.21.11')).available).toBe(true)
    const setting = JSON.parse(readFileSync(join(profile, 'studio-settings.json'), 'utf8'))
    expect(setting.vanillaJar).toBe(jarPath)
    const second = new VanillaAssetService(profile)
    const info = await second.load('1.21.11')
    expect(info.available).toBe(true)
    expect(info.assetVersion).toBe('1.21.11')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('选择非 jar 或损坏 jar 返回明确不可用状态', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mcstudio-assets-bad-'))
  try {
    const bad = join(dir, 'bad.jar')
    writeFileSync(bad, 'not a zip')
    const service = new VanillaAssetService(join(dir, 'profile'))
    const result = await service.chooseJar(bad, '1.21.11')
    expect(result.available).toBe(false)
    expect(result.error).toMatch(/客户端|jar|读取/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('在线下载客户端 jar 支持官方源与镜像源，并校验 SHA-1 与持久化来源', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mcstudio-assets-download-'))
  const jar = await makeFakeClientJar()
  const sha1 = createHash('sha1').update(jar).digest('hex')
  const urls: string[] = []
  const jsonReader = async (url: string) => {
    urls.push(url)
    if (url === 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json') {
      return { versions: [{ id: '1.21.11', type: 'release', url: 'https://meta.test/1.21.11.json' }] }
    }
    if (url === 'https://meta.test/1.21.11.json') {
      return { downloads: { client: { url: 'https://client.test/1.21.11.jar', sha1, size: jar.length } } }
    }
    throw new Error(`unexpected metadata url: ${url}`)
  }
  const downloader = async (url: string) => { urls.push(url); return jar }
  try {
    const official = new VanillaAssetService(join(dir, 'official'), downloader, jsonReader)
    const officialInfo = await official.downloadClientJar('1.21.11', 'official')
    expect(officialInfo).toMatchObject({ available: true, source: 'official', assetVersion: '1.21.11' })
    expect(existsSync(officialInfo.jarPath!)).toBe(true)
    expect(JSON.parse(readFileSync(join(dir, 'official', 'studio-settings.json'), 'utf8')).assetSource).toBe('official')

    const mirror = new VanillaAssetService(join(dir, 'mirror'), downloader, jsonReader, downloader)
    const mirrorInfo = await mirror.downloadClientJar('1.21.11', 'mirror')
    expect(mirrorInfo).toMatchObject({ available: true, source: 'mirror' })
    expect(urls).toContain('https://bmclapi2.bangbang93.com/version/1.21.11/client')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
