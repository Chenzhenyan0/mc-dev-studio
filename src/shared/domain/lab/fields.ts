import { validateNamespace, validateRecipeName } from '../paths'

/** 只接受显式命名空间，不猜测第三方资源是否存在。 */
export function resource(value: string, label: string, allowTag = false): string {
  const id = allowTag && value.startsWith('#') ? value.slice(1) : value
  const parts = id.split(':')
  if (parts.length !== 2 || validateNamespace(parts[0]) || validateRecipeName(parts[1])) {
    throw new Error(`${label}应写成 namespace:path${allowTag ? '，标签写成 #namespace:path' : ''}，仅使用小写资源标识符。`)
  }
  return value
}

export function numeric(value: string, label: string, min: number, max: number, integer = true): number {
  const parsed = Number(value)
  if (!/^-?(?:\d+\.?\d*|\.\d+)$/.test(value) || !Number.isFinite(parsed) || (integer && !Number.isSafeInteger(parsed)) || parsed < min || parsed > max) {
    throw new Error(`${label}必须是 ${min} 到 ${max} 之间的${integer ? '整数' : '数值'}。`)
  }
  return parsed
}
