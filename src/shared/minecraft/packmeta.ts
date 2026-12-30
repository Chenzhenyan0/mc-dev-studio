import { VERSIONS, getVersion, requireVersion, tupleKey } from './versions'
import type { FormatTuple, ImportedMeta, PackMetaFile } from '../domain/types'

export interface ParsedPackMeta extends ImportedMeta {
  packFormat?: number
  minFormat?: FormatTuple
  maxFormat?: FormatTuple
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseFormatValue(value: unknown): FormatTuple | null {
  if (typeof value === 'number' && Number.isInteger(value) && value >= 0) return { major: value }
  if (Array.isArray(value) && value.length >= 1 && value.length <= 2 && value.every((n) => typeof n === 'number' && Number.isInteger(n) && n >= 0)) {
    return { major: value[0], minor: value[1] ?? 0 }
  }
  return null
}

function parseSupportedFormats(value: unknown): { min: FormatTuple; max: FormatTuple } | null {
  if (typeof value === 'number' && Number.isInteger(value) && value >= 0) {
    return { min: { major: value }, max: { major: value } }
  }
  if (!Array.isArray(value) || value.length !== 2) return null
  const min = parseFormatValue(value[0])
  const max = parseFormatValue(value[1])
  return min && max ? { min, max } : null
}

export function formatTupleText(tuple: FormatTuple): string {
  if (tuple.minor === undefined) return String(tuple.major)
  return `${tuple.major}.${tuple.minor}`
}

export function flattenDescription(value: unknown, depth = 0): string {
  if (depth > 12) return ''
  if (typeof value === 'string') return value
  if (Array.isArray(value)) return value.map((part) => flattenDescription(part, depth + 1)).join('')
  if (isPlainObject(value)) {
    const text = typeof value.text === 'string' ? value.text : ''
    const translate = typeof value.translate === 'string' && !text ? value.translate : ''
    const fallback = typeof value.fallback === 'string' && !text && !translate ? value.fallback : ''
    const extra = Array.isArray(value.extra) ? flattenDescription(value.extra, depth + 1) : ''
    return `${text || translate || fallback}${extra}`
  }
  return ''
}

export function parsePackMetaText(text: string): ParsedPackMeta {
  let data: unknown
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    throw new Error('pack.mcmeta 不是合法的 JSON 文件，请检查括号、引号和逗号。')
  }
  return parsePackMetaObject(data)
}

export function parsePackMetaObject(data: unknown): ParsedPackMeta {
  if (!isPlainObject(data)) throw new Error('pack.mcmeta 的根节点必须是一个 JSON 对象。')
  const pack = data.pack
  if (!isPlainObject(pack)) throw new Error('pack.mcmeta 缺少 pack 对象。')
  let packFormat: number | undefined
  if (pack.pack_format !== undefined) {
    if (typeof pack.pack_format !== 'number' || !Number.isInteger(pack.pack_format) || pack.pack_format < 0) {
      throw new Error('pack.mcmeta 的 pack.pack_format 必须是大于等于 0 的整数。')
    }
    packFormat = pack.pack_format
  }
  let minFormat: FormatTuple | undefined
  let maxFormat: FormatTuple | undefined
  if (pack.min_format !== undefined) {
    const parsed = parseFormatValue(pack.min_format)
    if (!parsed) throw new Error('pack.mcmeta 的 pack.min_format 必须是整数，或包含 1～2 个整数的数组，例如 [94, 1]。')
    minFormat = parsed
  }
  if (pack.max_format !== undefined) {
    const parsed = parseFormatValue(pack.max_format)
    if (!parsed) throw new Error('pack.mcmeta 的 pack.max_format 必须是整数，或包含 1～2 个整数的数组，例如 [94, 1]。')
    maxFormat = parsed
  }
  if (pack.supported_formats !== undefined) {
    const supported = parseSupportedFormats(pack.supported_formats)
    if (!supported) throw new Error('pack.mcmeta 的 pack.supported_formats 必须是两个格式号或两个 [主版本, 次版本] 数组，例如 [0, 81]。')
    if (!minFormat && !maxFormat) {
      minFormat = supported.min
      maxFormat = supported.max
    }
  }
  if (packFormat === undefined && !minFormat && !maxFormat) {
    throw new Error('pack.mcmeta 缺少 pack_format，或 1.21.9+ 使用的 min_format / max_format。')
  }
  if (minFormat && maxFormat) {
    const low = tupleKey(minFormat.major, minFormat.minor ?? 0)
    const high = tupleKey(maxFormat.major, maxFormat.minor ?? 0)
    if (low > high) throw new Error('pack.mcmeta 中 min_format 不能大于 max_format。')
  }
  if (pack.description !== undefined && typeof pack.description !== 'string' && typeof pack.description !== 'object') {
    throw new Error('pack.mcmeta 的 pack.description 必须是字符串或文本组件。')
  }
  return {
    packFormat,
    minFormat,
    maxFormat,
    description: flattenDescription(pack.description).trim()
  }
}

export function detectCompatibleVersions(meta: ImportedMeta): string[] {
  if (meta.minFormat || meta.maxFormat) {
    const lowTuple = meta.minFormat ?? meta.maxFormat
    const highTuple = meta.maxFormat ?? meta.minFormat
    if (!lowTuple || !highTuple) return []
    const low = tupleKey(lowTuple.major, lowTuple.minor ?? 0)
    const high = tupleKey(highTuple.major, highTuple.minor ?? 0)
    return VERSIONS.filter((profile) => {
      const value = tupleKey(profile.pack.major, profile.pack.minor)
      return value >= low && value <= high
    }).map((profile) => profile.id)
  }
  if (meta.packFormat === undefined) return []
  return VERSIONS.filter((profile) => profile.pack.major === meta.packFormat).map((profile) => profile.id)
}

export function packMetaFormatText(meta: ImportedMeta): string {
  if (meta.minFormat || meta.maxFormat) {
    const low = formatTupleText(meta.minFormat ?? meta.maxFormat ?? { major: 0 })
    const high = formatTupleText(meta.maxFormat ?? meta.minFormat ?? { major: 0 })
    return low === high ? low : `${low}–${high}`
  }
  return meta.packFormat === undefined ? '未知' : String(meta.packFormat)
}

export function buildPackMetaForFormat(format: { major: number; minor: number }, style: 'pack_format' | 'range', description: string): PackMetaFile {
  if (style === 'range') {
    return {
      pack: {
        description,
        pack_format: format.major,
        min_format: [format.major, format.minor],
        max_format: [format.major, format.minor]
      }
    }
  }
  return { pack: { description, pack_format: format.major } }
}

export function buildPackMetaRecord(version: string, description: string): PackMetaFile {
  const profile = requireVersion(version)
  return buildPackMetaForFormat(profile.pack, profile.packMetaStyle, description)
}

export function buildResourcePackMetaRecord(version: string, description: string): PackMetaFile {
  const profile = requireVersion(version)
  return buildPackMetaForFormat(profile.resourcePack, profile.packMetaStyle, description)
}

export function resourcePackFormatLabel(version: string): string {
  const profile = getVersion(version)
  if (!profile) return '未知'
  if (profile.resourcePack.minor === 0 && profile.packMetaStyle === 'pack_format') return String(profile.resourcePack.major)
  return `${profile.resourcePack.major}.${profile.resourcePack.minor}`
}

export function packMetaForProfile(version: string): ImportedMeta {
  const profile = getVersion(version)
  if (!profile) return { description: '' }
  return {
    description: '',
    packFormat: profile.pack.major,
    minFormat: profile.packMetaStyle === 'range' ? { major: profile.pack.major, minor: profile.pack.minor } : undefined,
    maxFormat: profile.packMetaStyle === 'range' ? { major: profile.pack.major, minor: profile.pack.minor } : undefined
  }
}
