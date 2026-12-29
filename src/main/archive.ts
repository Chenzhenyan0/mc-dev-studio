import { lstat, readFile, readdir } from 'node:fs/promises'
import { join, relative, resolve, sep } from 'node:path'
import yauzl from 'yauzl'
import { assertSafeRelativePath } from '../shared/domain/paths'

export interface ReadLimits {
  maxTotalBytes?: number
  maxEntryBytes?: number
  maxFiles?: number
}

export const DEFAULT_MAX_TOTAL_BYTES = 128 * 1024 * 1024
export const DEFAULT_MAX_ENTRY_BYTES = 32 * 1024 * 1024
export const DEFAULT_MAX_FILES = 10000

/** Join a validated data-pack-relative path below root; rejects traversal and Windows hazards. */
export function safeJoin(root: string, rel: string): string {
  const cleaned = assertSafeRelativePath(rel)
  const base = resolve(root)
  const full = resolve(base, ...cleaned.split('/'))
  if (full !== base && !full.startsWith(base + sep)) throw new Error(`路径越界：${rel}`)
  return full
}

/** Recursively read a folder into forward-slash relative paths. Symbolic links are skipped. */
export async function readFolder(root: string, limits: ReadLimits = {}): Promise<Map<string, Buffer>> {
  const maxTotal = limits.maxTotalBytes ?? DEFAULT_MAX_TOTAL_BYTES
  const maxEntry = limits.maxEntryBytes ?? DEFAULT_MAX_ENTRY_BYTES
  const maxFiles = limits.maxFiles ?? DEFAULT_MAX_FILES
  const base = resolve(root)
  const out = new Map<string, Buffer>()
  let total = 0
  async function walk(dir: string): Promise<void> {
    const entries = await readdir(dir, { withFileTypes: true })
    for (const entry of entries) {
      const full = join(dir, entry.name)
      const info = await lstat(full)
      if (info.isSymbolicLink()) continue
      if (info.isDirectory()) {
        await walk(full)
        continue
      }
      if (!info.isFile()) continue
      if (out.size >= maxFiles) throw new Error(`数据包文件数量超过上限（${maxFiles} 个），请确认选择的是数据包文件夹。`)
      if (info.size > maxEntry) throw new Error(`文件过大，超过单个文件 ${Math.round(maxEntry / 1024 / 1024)} MB 的上限：${entry.name}`)
      total += info.size
      if (total > maxTotal) throw new Error(`数据包总大小超过 ${Math.round(maxTotal / 1024 / 1024)} MB 上限。`)
      const rel = relative(base, full).replace(/\\/g, '/')
      const data = await readFile(full)
      if (data.byteLength > maxEntry) throw new Error(`文件过大：${rel}`)
      out.set(rel, data)
    }
  }
  await walk(base)
  return out
}

/** Read a ZIP buffer with entry count, size, duplicate and traversal protection. */
export function readZip(buffer: Buffer, limits: ReadLimits = {}): Promise<Map<string, Buffer>> {
  const maxTotal = limits.maxTotalBytes ?? DEFAULT_MAX_TOTAL_BYTES
  const maxEntry = limits.maxEntryBytes ?? DEFAULT_MAX_ENTRY_BYTES
  const maxFiles = limits.maxFiles ?? DEFAULT_MAX_FILES
  return new Promise((resolvePromise, reject) => {
    yauzl.fromBuffer(buffer, { lazyEntries: true }, (error, zip) => {
      if (error || !zip) {
        reject(new Error('无法读取 ZIP 压缩包，文件可能已损坏、加密或不是有效的 ZIP。'))
        return
      }
      const out = new Map<string, Buffer>()
      let total = 0
      let settled = false
      const finish = (): void => {
        if (settled) return
        settled = true
        resolvePromise(out)
      }
      const fail = (err: Error): void => {
        if (settled) return
        settled = true
        try { zip.close() } catch { /* already closed */ }
        reject(err)
      }
      zip.on('entry', (entry: yauzl.Entry) => {
        if (settled) return
        const rawName = entry.fileName.replace(/\\/g, '/')
        if (rawName.endsWith('/')) {
          zip.readEntry()
          return
        }
        let name: string
        try {
          name = assertSafeRelativePath(rawName)
        } catch (err) {
          fail(new Error(`ZIP 中包含不安全的文件路径：${(err as Error).message}`))
          return
        }
        if (out.has(name)) {
          fail(new Error(`ZIP 内存在重名文件：${name}`))
          return
        }
        if (out.size >= maxFiles) {
          fail(new Error(`ZIP 内文件数量超过上限（${maxFiles} 个）。`))
          return
        }
        if (entry.uncompressedSize > maxEntry) {
          fail(new Error(`ZIP 条目过大，超过单个文件上限：${name}`))
          return
        }
        total += entry.uncompressedSize
        if (total > maxTotal) {
          fail(new Error(`ZIP 解压后总大小超过 ${Math.round(maxTotal / 1024 / 1024)} MB 上限。`))
          return
        }
        zip.openReadStream(entry, (streamError, stream) => {
          if (streamError || !stream) {
            fail(new Error(`读取 ZIP 条目失败：${name}`))
            return
          }
          const chunks: Buffer[] = []
          let received = 0
          stream.on('data', (chunk: Buffer) => {
            if (settled) return
            received += chunk.length
            if (received > maxEntry || total - entry.uncompressedSize + received > maxTotal) {
              stream.destroy()
              fail(new Error(`ZIP 条目解压后超过大小上限：${name}`))
              return
            }
            chunks.push(chunk)
          })
          stream.on('error', () => fail(new Error(`读取 ZIP 条目失败：${name}`)))
          stream.on('end', () => {
            if (settled) return
            out.set(name, Buffer.concat(chunks, received))
            zip.readEntry()
          })
        })
      })
      zip.on('error', (err: Error) => {
        if (/\.\.|relative path|invalid characters|absolute path/i.test(err.message)) {
          fail(new Error('ZIP 中包含不安全的文件路径，已拒绝读取。'))
          return
        }
        fail(new Error(/signature|end of central directory|invalid|encrypted/i.test(err.message) ? 'ZIP 文件损坏、被加密或结构不受支持。' : `无法读取 ZIP：${err.message}`))
      })
      zip.on('end', finish)
      zip.readEntry()
    })
  })
}
