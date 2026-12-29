import { compile, pathFor, type Draft } from '../core/recipe'
import { formatOf } from '../core/versions'

const reserved = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i

export function packMeta(version:string, description:string) {
  const { major, minor } = formatOf(version)
  if (minor === undefined) return { pack:{ description, pack_format: major } }
  return { pack:{ description, pack_format: major, min_format:[major,minor], max_format:[major,minor] } }
}

export function buildPack(input:{version:string, description:string, recipes:Draft[]}):Map<string,Buffer> {
  const files = new Map<string,Buffer>()
  files.set('pack.mcmeta', Buffer.from(JSON.stringify(packMeta(input.version,input.description),null,2)+'\n','utf8'))
  for (const draft of input.recipes) {
    const { json, errors } = compile(draft, input.version)
    if (!json) throw new Error(`配方 ${draft.namespace}:${draft.name} 无效：${errors.join('；')}`)
    files.set(pathFor(draft), Buffer.from(JSON.stringify(json,null,2)+'\n','utf8'))
  }
  return files
}

// 目录名/文件名安全校验：拒绝设备名、非法字符、结尾点或空格。
export function assertSafeTarget(target:string, exists:(p:string)=>boolean) {
  const normalized = target.replace(/\\/g,'/')
  const segments = normalized.split('/').filter(Boolean)
  const leaf = segments.at(-1) || ''
  if (!leaf) throw new Error('请选择一个目标目录。')
  if (reserved.test(leaf)) throw new Error(`目标名 ${leaf} 是 Windows 保留设备名。`)
  if (/[<>:"|?*\u0000-\u001f]/.test(leaf)) throw new Error('目标名包含 Windows 不允许的字符。')
  if (/[. ]$/.test(leaf)) throw new Error('目标名不能以点或空格结尾。')
  if (exists(target)) throw new Error('目标目录已存在，请换一个名称以免覆盖。')
}
