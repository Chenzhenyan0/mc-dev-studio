import { validateFunctionName, validateNamespace } from './paths'
import type { FunctionDraft, RecipeIssue } from './types'
import { getVersion } from '../minecraft/versions'

export type FunctionTagRole = 'load' | 'tick'

export const FUNCTION_TAG_META: Array<{ value: FunctionTagRole; label: string; description: string }> = [
  {
    value: 'load',
    label: '加载时执行',
    description: '生成 data/minecraft/tags/<function>/load.json；执行 /reload、进入世界或启用数据包时运行。'
  },
  {
    value: 'tick',
    label: '每刻执行',
    description: '生成 data/minecraft/tags/<function>/tick.json；每个游戏刻运行一次，注意控制命令开销。'
  }
]

/**
 * Java 1.21 起函数目录由 `functions` 改为 `function`，函数标签目录同步变化。
 * The wiki calls this out explicitly so both old and new data packs can coexist.
 */
export function functionDirectoryForVersion(version: string): 'function' | 'functions' {
  const profile = getVersion(version)
  if (!profile) return 'function'
  const [major, minor] = profile.id.split('.').map((part) => Number(part))
  return major > 1 || (major === 1 && minor >= 21) ? 'function' : 'functions'
}

export function functionPathForVersion(fn: Pick<FunctionDraft, 'namespace' | 'name'>, version: string): string {
  return `data/${fn.namespace}/${functionDirectoryForVersion(version)}/${fn.name}.mcfunction`
}

export function functionTagPathForVersion(role: FunctionTagRole, version: string): string {
  return `data/minecraft/tags/${functionDirectoryForVersion(version)}/${role}.json`
}

export function functionId(fn: Pick<FunctionDraft, 'namespace' | 'name'>): string {
  return `${fn.namespace}:${fn.name}`
}

export function normalizeFunctionContent(content: string): string {
  const normalized = String(content ?? '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  if (normalized.length === 0 || normalized.endsWith('\n')) return normalized
  return `${normalized}\n`
}

function pushIssue(issues: RecipeIssue[], severity: 'error' | 'warning', code: string, path: string, message: string): void {
  issues.push({ severity, code, path, message })
}

export interface FunctionCompileResult {
  content: string
  issues: RecipeIssue[]
  errors: RecipeIssue[]
  warnings: RecipeIssue[]
}

/**
 * Validate a function against the rules from the Minecraft Wiki tutorial:
 * one command per line, no leading slash, `#` comments, `\` continuation and
 * `$` macro lines with `$(name)` placeholders.
 */
export function compileFunction(fn: FunctionDraft, version: string): FunctionCompileResult {
  const issues: RecipeIssue[] = []
  const namespaceError = validateNamespace(fn.namespace)
  if (namespaceError) pushIssue(issues, 'error', 'namespace', 'namespace', namespaceError)
  const nameError = validateFunctionName(fn.name)
  if (nameError) pushIssue(issues, 'error', 'name', 'name', nameError)
  if (typeof fn.content !== 'string') {
    pushIssue(issues, 'error', 'content-type', 'content', '函数内容必须是文本。')
  } else if (fn.content.length > 256 * 1024) {
    pushIssue(issues, 'error', 'content-length', 'content', '函数内容不能超过 256 KB。')
  }

  const content = normalizeFunctionContent(fn.content)
  const lines = content.split('\n')
  if (lines.length > 10000) pushIssue(issues, 'error', 'line-count', 'content', '函数文件不能超过 10000 行。')
  let commandCount = 0
  let macroLines = 0
  let macroPlaceholderCount = 0
  lines.forEach((line, index) => {
    const trimmed = line.trimStart()
    if (!trimmed) return
    if (trimmed.startsWith('#')) return
    commandCount += 1
    if (trimmed.startsWith('/')) {
      pushIssue(issues, 'error', 'leading-slash', `content.line.${index + 1}`, `第 ${index + 1} 行不能以 / 开头：函数文件中的命令不带前导斜杠。`)
    }
    if (trimmed.startsWith('$')) {
      macroLines += 1
      const placeholders = [...trimmed.matchAll(/\$\(([^)]*)\)/g)]
      macroPlaceholderCount += placeholders.length
      if (placeholders.length === 0) {
        pushIssue(issues, 'error', 'macro-empty', `content.line.${index + 1}`, `第 ${index + 1} 行是宏行，但没有 $(名称) 参数。`)
      }
      for (const match of placeholders) {
        if (!/^[A-Za-z0-9_]+$/.test(match[1])) {
          pushIssue(issues, 'error', 'macro-name', `content.line.${index + 1}`, `第 ${index + 1} 行的宏参数“${match[1]}”不合法：只能使用英文字母、数字和下划线。`)
        }
      }
    }
    if (/^execute\s+run\s+/i.test(trimmed)) {
      pushIssue(issues, 'warning', 'execute-run', `content.line.${index + 1}`, `第 ${index + 1} 行的 execute run 是多余子命令，可以直接写后面的命令。`)
    }
    if (fn.tick && /\bexecute\s+as\s+@e\b/i.test(trimmed) && !/@e\[[^\]]*\btype=/i.test(trimmed)) {
      pushIssue(issues, 'warning', 'tick-selector', `content.line.${index + 1}`, `第 ${index + 1} 行的 tick 函数使用了 @e 但没有 type= 限制，建议添加实体类型以降低性能开销。`)
    }
    if (fn.tick && /\bdata\s+(get|modify|merge|remove)\b.*\bentity\b/i.test(trimmed)) {
      pushIssue(issues, 'warning', 'tick-nbt', `content.line.${index + 1}`, `第 ${index + 1} 行在 tick 函数中操作实体 NBT，开销较高；可考虑 execute if items、谓词或命令存储。`)
    }
    if (fn.tick && /\bschedule\s+function\b/i.test(trimmed)) {
      pushIssue(issues, 'warning', 'tick-schedule', `content.line.${index + 1}`, `第 ${index + 1} 行在 tick 函数中使用 schedule function，通常可改为 load 触发或延长执行周期。`)
    }
  })
  if (commandCount === 0) {
    pushIssue(issues, 'warning', 'empty', 'content', '函数里还没有可执行的命令；空函数可以导出，但通常不会产生效果。')
  }
  if (macroLines > 0 && (fn.load || fn.tick)) {
    pushIssue(issues, 'warning', 'macro-tag', 'content', '函数包含宏行，需要传入参数；挂到 load/tick 标签时没有参数，游戏执行可能报错。')
  }
  if (macroPlaceholderCount > 8) {
    pushIssue(issues, 'warning', 'macro-cache', 'content', `宏函数使用了 ${macroPlaceholderCount} 个参数，游戏只缓存前 8 个参数；建议拆成多个参数不超过 8 个的宏函数。`)
  }
  if (!getVersion(version)) pushIssue(issues, 'error', 'unsupported-version', 'version', `不支持的游戏版本“${version}”。`)

  return {
    content,
    issues,
    errors: issues.filter((issue) => issue.severity === 'error'),
    warnings: issues.filter((issue) => issue.severity === 'warning')
  }
}
