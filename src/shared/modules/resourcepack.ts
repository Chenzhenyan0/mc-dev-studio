import { isSafeRelativePath, validateDescription, validateNamespace, validateProjectName } from '../domain/paths'
import type { VirtualFile } from './virtual'
import { jsonFile, pngFile, sortedFiles, textFile } from './virtual'
import { getVanillaItem, parseItemId } from '../minecraft/items'
import { buildResourcePackMetaRecord, resourcePackFormatLabel } from '../minecraft/packmeta'
import { getVersion } from '../minecraft/versions'

export interface ImageAsset {
  base64: string
  width: number
  height: number
  fileName?: string
}

export interface TextureOverride {
  id: string
  itemId: string
  textureName: string
  image: ImageAsset
  note?: string
}

export interface ResourcePackProject {
  format: 'mc-dev-studio-resourcepack'
  schemaVersion: 1
  name: string
  description: string
  version: string
  namespace: string
  overrides: TextureOverride[]
  icon?: ImageAsset
}

export interface ResourcePackIssue {
  severity: 'error' | 'warning'
  path: string
  message: string
}

function bytesFromBase64(base64: string): Uint8Array | null {
  try {
    const clean = base64.replace(/\s+/g, '')
    const binary = atob(clean)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    return bytes
  } catch {
    return null
  }
}

export function pngInfoFromBase64(base64: string): { width: number; height: number } | null {
  const bytes = bytesFromBase64(base64)
  if (!bytes || bytes.length < 24) return null
  const signature = [137, 80, 78, 71, 13, 10, 26, 10]
  for (let i = 0; i < signature.length; i++) if (bytes[i] !== signature[i]) return null
  if (String.fromCharCode(...bytes.slice(12, 16)) !== 'IHDR') return null
  const readU32 = (offset: number) => ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0
  const width = readU32(16)
  const height = readU32(20)
  return width > 0 && height > 0 ? { width, height } : null
}

export function validateImageAsset(image: ImageAsset | undefined, path: string): ResourcePackIssue[] {
  if (!image || !image.base64) return [{ severity: 'error', path, message: '请选择一张 PNG 物品贴图。' }]
  const info = pngInfoFromBase64(image.base64)
  if (!info) return [{ severity: 'error', path, message: '贴图不是合法的 PNG 文件。' }]
  if (info.width > 4096 || info.height > 4096) return [{ severity: 'error', path, message: '贴图尺寸不能超过 4096×4096 像素。' }]
  const issues: ResourcePackIssue[] = []
  if (info.width !== image.width || info.height !== image.height) {
    issues.push({ severity: 'error', path, message: '贴图尺寸记录与实际 PNG 不一致，请重新选择文件。' })
  }
  if ((info.width & (info.width - 1)) !== 0 || (info.height & (info.height - 1)) !== 0) {
    issues.push({ severity: 'warning', path, message: '贴图尺寸不是 2 的幂。Minecraft 可以读取，但原版材质通常使用 16×16、32×32 等尺寸。' })
  }
  return issues
}

export function createResourcePackProject(version: string): ResourcePackProject {
  return {
    format: 'mc-dev-studio-resourcepack',
    schemaVersion: 1,
    name: '我的资源包',
    description: '我的 Minecraft Java 版资源包',
    version,
    namespace: 'custom',
    overrides: []
  }
}

export function itemTextureDefaultName(itemId: string): string {
  const parsed = parseItemId(itemId)
  return parsed.ok ? parsed.path.replace(/[^a-z0-9_.-]/g, '_') : 'custom_texture'
}

export function resourcePackItemModelPath(version: string, itemPath: string): string {
  const index = ['1.21', '1.21.1', '1.21.2', '1.21.3', '1.21.4', '1.21.5', '1.21.6', '1.21.7', '1.21.8', '1.21.9', '1.21.10', '1.21.11'].indexOf(version)
  return index >= 4 ? `assets/minecraft/items/${itemPath}.json` : `assets/minecraft/models/item/${itemPath}.json`
}

export function usesItemDefinitions(version: string): boolean {
  const profile = getVersion(version)
  if (!profile) return false
  return ['1.21.4', '1.21.5', '1.21.6', '1.21.7', '1.21.8', '1.21.9', '1.21.10', '1.21.11'].includes(profile.id)
}

export function validateResourcePack(project: ResourcePackProject): ResourcePackIssue[] {
  const issues: ResourcePackIssue[] = []
  const nameError = validateProjectName(project.name)
  if (nameError) issues.push({ severity: 'error', path: 'name', message: nameError })
  const descriptionError = validateDescription(project.description)
  if (descriptionError) issues.push({ severity: 'error', path: 'description', message: descriptionError })
  if (!getVersion(project.version)) issues.push({ severity: 'error', path: 'version', message: '请选择受支持的 Minecraft Java 版正式版。' })
  const namespaceError = validateNamespace(project.namespace)
  if (namespaceError) issues.push({ severity: 'error', path: 'namespace', message: namespaceError })
  if (!Array.isArray(project.overrides) || project.overrides.length === 0) {
    issues.push({ severity: 'error', path: 'overrides', message: '至少添加一个物品贴图覆盖。' })
  }
  const seenItems = new Set<string>()
  const seenTextures = new Set<string>()
  for (const [index, override] of (project.overrides ?? []).entries()) {
    const parsed = parseItemId(override.itemId)
    if (!parsed.ok) {
      issues.push({ severity: 'error', path: `overrides.${index}.itemId`, message: `物品 ID 无效：${parsed.error}` })
    } else if (parsed.namespace !== 'minecraft') {
      issues.push({ severity: 'error', path: `overrides.${index}.itemId`, message: '资源包贴图工作台当前只支持替换 Minecraft 原版物品的外观，请选择物品库中的原版物品。' })
    } else if (!getVanillaItem(parsed.path, project.version)) {
      issues.push({ severity: 'error', path: `overrides.${index}.itemId`, message: `${parsed.id} 在所选 Java ${project.version} 的原版物品表中不存在。` })
    }
    if (seenItems.has(override.itemId)) issues.push({ severity: 'error', path: `overrides.${index}.itemId`, message: `物品 ${override.itemId} 已经有贴图覆盖，请删除重复项。` })
    seenItems.add(override.itemId)
    if (!/^[a-z0-9_.-]+$/.test(override.textureName) || override.textureName.length > 80 || override.textureName.endsWith('.')) {
      issues.push({ severity: 'error', path: `overrides.${index}.textureName`, message: '贴图文件名只能使用小写字母、数字、下划线、点或短横线，且不能以点结尾。' })
    }
    if (seenTextures.has(override.textureName)) issues.push({ severity: 'error', path: `overrides.${index}.textureName`, message: `贴图文件名 ${override.textureName} 重复，请换一个名称。` })
    seenTextures.add(override.textureName)
    issues.push(...validateImageAsset(override.image, `overrides.${index}.image`))
    if (override.image?.fileName && override.image.fileName.endsWith('.mcmeta')) {
      issues.push({ severity: 'warning', path: `overrides.${index}.image`, message: '动画贴图需要同时导出 .png.mcmeta 文件；当前版本只保存静态 PNG。' })
    }
  }
  if (project.icon) issues.push(...validateImageAsset(project.icon, 'icon').map((issue) => ({ ...issue, severity: issue.severity === 'error' ? 'error' as const : 'warning' as const })))
  return issues
}

export function buildResourcePackFiles(project: ResourcePackProject): VirtualFile[] {
  const issues = validateResourcePack(project)
  const errors = issues.filter((issue) => issue.severity === 'error')
  if (errors.length > 0) throw new Error(`资源包尚未通过校验：${errors.slice(0, 3).map((issue) => issue.message).join('；')}`)
  const files: VirtualFile[] = []
  const meta = buildResourcePackMetaRecord(project.version, project.description)
  files.push(jsonFile('pack.mcmeta', meta))
  if (project.icon) files.push(pngFile('pack.png', project.icon.base64))
  const modern = usesItemDefinitions(project.version)
  for (const override of project.overrides) {
    const parsed = parseItemId(override.itemId)
    if (!parsed.ok) continue
    const itemPath = parsed.path
    const texturePath = `assets/${project.namespace}/textures/item/${override.textureName}.png`
    const itemModelPath = `assets/${project.namespace}/models/item/${override.textureName}.json`
    if (!isSafeRelativePath(texturePath) || !isSafeRelativePath(itemModelPath)) throw new Error('内部错误：资源包文件名不安全。')
    files.push(pngFile(texturePath, override.image.base64))
    files.push(jsonFile(itemModelPath, {
      parent: 'minecraft:item/generated',
      textures: { layer0: `${project.namespace}:item/${override.textureName}` }
    }))
    if (modern) {
      const itemDefinitionPath = `assets/minecraft/items/${itemPath}.json`
      files.push(jsonFile(itemDefinitionPath, {
        model: { type: 'minecraft:model', model: `${project.namespace}:item/${override.textureName}` }
      }))
    } else {
      files.push(jsonFile(`assets/minecraft/models/item/${itemPath}.json`, {
        parent: 'minecraft:item/generated',
        textures: { layer0: `${project.namespace}:item/${override.textureName}` }
      }))
    }
  }
  files.push(textFile('README.txt', `资源包：${project.name}\n适用：Minecraft Java ${project.version}（资源包格式 ${resourcePackFormatLabel(project.version)}）\n将本文件夹或 ZIP 放入 .minecraft/resourcepacks/，在游戏中启用。\n`))
  return sortedFiles(files)
}
