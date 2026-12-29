import { join, normalize, sep } from 'node:path'
import { versions, formatOf } from '../core/versions'

// 安全拼接：拒绝绝对路径、盘符与 .. 穿越，保证结果仍在 root 之下。
export function safeJoin(root:string, rel:string) {
  const cleaned = rel.replace(/\\/g, '/')
  if (cleaned.startsWith('/') || /^[a-zA-Z]:/.test(cleaned) || cleaned.split('/').some(s => s === '..')) {
    throw new Error(`不安全的路径：${rel}`)
  }
  const full = normalize(join(root, cleaned))
  const base = normalize(root + sep)
  if (full !== normalize(root) && !full.startsWith(base)) throw new Error(`路径越界：${rel}`)
  return full
}

export type PackMeta = { pack_format:number, description:string, min_format?:number[], max_format?:number[] }

export function readPackMeta(text:string):PackMeta {
  let data:any
  try { data = JSON.parse(text) } catch { throw new Error('pack.mcmeta 不是合法的 JSON。') }
  const pack = data?.pack
  if (!pack || typeof pack !== 'object') throw new Error('pack.mcmeta 缺少 pack 字段。')
  if (!Number.isInteger(pack.pack_format)) throw new Error('pack.mcmeta 缺少合法的 pack_format。')
  return {
    pack_format: pack.pack_format,
    description: typeof pack.description === 'string' ? pack.description : '',
    min_format: pack.min_format,
    max_format: pack.max_format
  }
}

// 按数据包格式主号反查可能的游戏版本（一个格式号可能对应多个正式版）。
export function detectVersion(format:number):string[] {
  return versions.filter(v => formatOf(v.id).major === format).map(v => v.id)
}

import { readdir, readFile, lstat } from 'node:fs/promises'
import { relative } from 'node:path'

// 递归读取文件夹为相对路径 → 字节映射。跳过符号链接，防止越界读取。
export async function readFolder(root:string):Promise<Map<string,Buffer>> {
  const out = new Map<string,Buffer>()
  async function walk(dir:string) {
    const entries = await readdir(dir, { withFileTypes:true })
    for (const entry of entries) {
      const full = join(dir, entry.name)
      const st = await lstat(full)
      if (st.isSymbolicLink()) continue
      if (st.isDirectory()) { await walk(full); continue }
      const rel = relative(root, full).replace(/\\/g, '/')
      out.set(rel, await readFile(full))
    }
  }
  await walk(root)
  return out
}

import yauzl from 'yauzl'

const DEFAULT_MAX_TOTAL = 64 * 1024 * 1024
const DEFAULT_MAX_ENTRY = 16 * 1024 * 1024

// 读取 ZIP 为相对路径 → 字节映射。拒绝路径穿越、重名与超限条目。
export function readZip(buf:Buffer, opts:{maxTotalBytes?:number, maxEntryBytes?:number} = {}):Promise<Map<string,Buffer>> {
  const maxTotal = opts.maxTotalBytes ?? DEFAULT_MAX_TOTAL
  const maxEntry = opts.maxEntryBytes ?? DEFAULT_MAX_ENTRY
  return new Promise((resolve, reject) => {
    yauzl.fromBuffer(buf, { lazyEntries:true }, (err, zip) => {
      if (err || !zip) return reject(new Error('无法读取 ZIP 文件。'))
      const out = new Map<string,Buffer>()
      let total = 0
      let settled = false
      const abort = (e:Error) => { if (settled) return; settled = true; try { zip.close() } catch {} reject(e) }
      zip.on('entry', (entry:yauzl.Entry) => {
        if (settled) return
        const name = entry.fileName.replace(/\\/g, '/')
        if (name.endsWith('/')) { zip.readEntry(); return }
        try { safeJoin('root', name) } catch (e) { return abort(e as Error) }
        if (out.has(name)) return abort(new Error(`ZIP 内存在重名文件：${name}`))
        if (entry.uncompressedSize > maxEntry) return abort(new Error(`ZIP 条目过大，超过上限：${name}`))
        total += entry.uncompressedSize
        if (total > maxTotal) return abort(new Error('ZIP 解压后总大小超过上限。'))
        zip.openReadStream(entry, (e2, stream) => {
          if (e2 || !stream) return abort(new Error(`读取 ZIP 条目失败：${name}`))
          const chunks:Buffer[] = []
          stream.on('data', (c:Buffer) => chunks.push(c))
          stream.on('error', () => abort(new Error(`读取 ZIP 条目失败：${name}`)))
          stream.on('end', () => { out.set(name, Buffer.concat(chunks)); zip.readEntry() })
        })
      })
      zip.on('error', (e:Error) => abort(new Error(/\.\.|invalid|path/i.test(e.message) ? `不安全的路径：${e.message}` : 'ZIP 文件损坏。')))
      zip.on('end', () => { if (!settled) { settled = true; resolve(out) } })
      zip.readEntry()
    })
  })
}
