export const RESERVED_WINDOWS_NAME = /^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i

const NAMESPACE_PATTERN = /^[a-z0-9_.-]+$/
const RECIPE_SEGMENT_PATTERN = /^[a-z0-9_.-]+$/

export function validateNamespace(value: string): string | null {
  if (typeof value !== 'string' || value.length === 0) return '请填写命名空间。'
  if (value.length > 64) return '命名空间不能超过 64 个字符。'
  if (value === '.' || value === '..') return '命名空间不能是“.”或“..”。'
  if (value.endsWith('.') || RESERVED_WINDOWS_NAME.test(value)) {
    return '命名空间不能以点结尾，也不能使用 CON、PRN、AUX、NUL、COM1、LPT1 等 Windows 保留名称。'
  }
  if (!NAMESPACE_PATTERN.test(value)) {
    return '命名空间只能使用小写英文字母、数字、下划线、点或短横线，不能包含空格、大写字母或斜杠。'
  }
  return null
}

export function validateRecipeName(value: string): string | null {
  if (typeof value !== 'string' || value.length === 0) return '请填写配方名。'
  if (value.length > 160) return '配方名不能超过 160 个字符。'
  if (value.startsWith('/') || value.endsWith('/')) return '配方名不能以 / 开头或结尾。'
  if (value.includes('\\')) return '配方名请使用正斜杠 / 分隔子目录，不要使用反斜杠。'
  const segments = value.split('/')
  for (const segment of segments) {
    if (!segment) return '配方名中不能出现连续的斜杠。'
    if (segment === '.' || segment === '..') return '配方名的每一段都不能是“.”或“..”。'
    if (segment.length > 80) return '配方名的单个目录段不能超过 80 个字符。'
    if (segment.endsWith('.') || RESERVED_WINDOWS_NAME.test(segment)) {
      return '配方名的每一段都不能以点结尾，也不能使用 CON、PRN、AUX、NUL、COM1、LPT1 等 Windows 保留名称。'
    }
    if (!RECIPE_SEGMENT_PATTERN.test(segment)) {
      return '配方名只能使用小写英文字母、数字、下划线、点或短横线；可用 / 分隔子目录，例如 tools/spare_pickaxe。'
    }
  }
  return null
}

export function validateFunctionName(value: string): string | null {
  if (typeof value !== 'string' || value.length === 0) return '请填写函数名。'
  if (value.length > 160) return '函数名不能超过 160 个字符。'
  if (value.startsWith('/') || value.endsWith('/')) return '函数名不能以 / 开头或结尾。'
  if (value.includes('\\')) return '函数名请使用正斜杠 / 分隔子目录，不要使用反斜杠。'
  const segments = value.split('/')
  for (const segment of segments) {
    if (!segment) return '函数名中不能出现连续的斜杠。'
    if (segment === '.' || segment === '..') return '函数名的每一段都不能是“.”或“..”。'
    if (segment.length > 80) return '函数名的单个目录段不能超过 80 个字符。'
    if (segment.endsWith('.') || RESERVED_WINDOWS_NAME.test(segment)) {
      return '函数名的每一段都不能以点结尾，也不能使用 CON、PRN、AUX、NUL、COM1、LPT1 等 Windows 保留名称。'
    }
    if (!RECIPE_SEGMENT_PATTERN.test(segment)) {
      return '函数名只能使用小写英文字母、数字、下划线、点或短横线；可用 / 分隔子目录，例如 tick/main。'
    }
  }
  return null
}

export function validateProjectName(value: string): string | null {
  if (typeof value !== 'string' || value.trim().length === 0) return '请填写数据包名称。'
  if (value.length > 80) return '数据包名称不能超过 80 个字符。'
  if (value !== value.trim()) return '数据包名称的开头和结尾不能有空格。'
  if (value === '.' || value === '..') return '数据包名称不能是“.”或“..”。'
  if (/[<>:"/\\|?*\u0000-\u001f]/.test(value)) return '数据包名称不能包含 < > : " / \\ | ? * 等 Windows 文件名不允许的字符。'
  if (/[. ]$/.test(value)) return '数据包名称不能以点或空格结尾。'
  if (RESERVED_WINDOWS_NAME.test(value)) return '数据包名称不能使用 CON、PRN、AUX、NUL、COM1、LPT1 等 Windows 保留名称。'
  return null
}

export function validateDescription(value: string): string | null {
  if (typeof value !== 'string' || value.trim().length === 0) return '请填写数据包描述，它会写入 pack.mcmeta 并显示在游戏的“选择数据包”界面。'
  if (value.length > 256) return '数据包描述不能超过 256 个字符。'
  return null
}

export function validateGroup(value: string): string | null {
  if (!value) return null
  if (value.trim().length !== value.length) return '配方书分组名称的开头和结尾不能有空格。'
  if (value.length > 128) return '配方书分组名称不能超过 128 个字符。'
  if (/[\u0000-\u001f]/.test(value)) return '配方书分组名称不能包含换行或控制字符。'
  return null
}

export function recipePath(namespace: string, name: string): string {
  return `data/${namespace}/recipe/${name}.json`
}

export function recipeLabel(recipe: { namespace: string; name: string }): string {
  return recipe.name ? `${recipe.namespace}:${recipe.name}` : `${recipe.namespace}:未命名配方`
}

export function assertSafeRelativePath(rel: string): string {
  if (typeof rel !== 'string' || rel.length === 0) throw new Error('文件路径不能为空。')
  if (rel.length > 512) throw new Error('文件路径过长。')
  const cleaned = rel.replace(/\\/g, '/')
  if (cleaned.startsWith('/') || /^[a-zA-Z]:/.test(cleaned)) throw new Error(`不安全的绝对路径：${rel}`)
  if (/[\u0000-\u001f]/.test(cleaned)) throw new Error(`路径包含控制字符：${rel}`)
  const parts = cleaned.split('/')
  for (const part of parts) {
    if (!part || part === '.' || part === '..') throw new Error(`不安全的路径片段：${rel}`)
    if (part.includes(':')) throw new Error(`路径包含不允许的冒号：${rel}`)
    if (/[<>"|?*]/.test(part)) throw new Error(`路径包含 Windows 不允许的字符：${rel}`)
    if (/[. ]$/.test(part)) throw new Error(`路径片段不能以点或空格结尾：${rel}`)
    if (RESERVED_WINDOWS_NAME.test(part)) throw new Error(`路径包含 Windows 保留名称：${rel}`)
  }
  return cleaned
}

export function isSafeRelativePath(rel: string): boolean {
  try {
    assertSafeRelativePath(rel)
    return true
  } catch {
    return false
  }
}

export function slugifyFileStem(value: string, fallback = 'my-datapack'): string {
  const cleaned = value
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-')
    .replace(/[. ]+$/g, '')
    .replace(/\s+/g, ' ')
  if (!cleaned || RESERVED_WINDOWS_NAME.test(cleaned)) return fallback
  return cleaned
}

export function createId(prefix = 'recipe'): string {
  const c = globalThis.crypto
  if (c && typeof c.randomUUID === 'function') return `${prefix}-${c.randomUUID()}`
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}
