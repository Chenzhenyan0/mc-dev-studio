import { expect, test } from 'vitest'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import JSZip from 'jszip'
import { readFolder, readZip, safeJoin } from '../src/main/archive'

function tempDir(prefix = 'mcstudio-test-'): string {
  return mkdtempSync(join(tmpdir(), prefix))
}

test('safeJoin 拒绝绝对路径、盘符与 .. 穿越', () => {
  expect(() => safeJoin('C:/root', '../evil.txt')).toThrow()
  expect(() => safeJoin('C:/root', 'a/../../evil.txt')).toThrow()
  expect(() => safeJoin('C:/root', 'C:/Windows/system.ini')).toThrow()
  expect(() => safeJoin('C:/root', '/etc/passwd')).toThrow()
  expect(safeJoin('C:/root', 'data/ok.json')).toMatch(/data[\\/]ok\.json$/)
})

test('readFolder 递归读取中文与空格目录并保留二进制字节', async () => {
  const root = tempDir('mcstudio-文件夹-')
  try {
    mkdirSync(join(root, 'data', '我的命名空间', 'recipe'), { recursive: true })
    writeFileSync(join(root, 'pack.mcmeta'), JSON.stringify({ pack: { pack_format: 94, description: '中文' } }))
    writeFileSync(join(root, 'data', '我的命名空间', 'recipe', 'a.json'), '{}')
    writeFileSync(join(root, 'data', '我的命名空间', 'blob.bin'), Buffer.from([0, 1, 2, 255]))
    const files = await readFolder(root)
    expect(files.has('pack.mcmeta')).toBe(true)
    expect(files.has('data/我的命名空间/recipe/a.json')).toBe(true)
    expect([...files.get('data/我的命名空间/blob.bin')!]).toEqual([0, 1, 2, 255])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

async function makeZip(entries: Record<string, string | Buffer>): Promise<Buffer> {
  const zip = new JSZip()
  for (const [name, data] of Object.entries(entries)) zip.file(name, data)
  return zip.generateAsync({ type: 'nodebuffer' })
}

test('readZip 可读取标准数据包并保留二进制', async () => {
  const buffer = await makeZip({
    'pack.mcmeta': JSON.stringify({ pack: { pack_format: 94, description: 'z' } }),
    'data/p/recipe/a.json': '{"type":"minecraft:crafting_shapeless"}',
    'data/p/x.bin': Buffer.from([9, 8, 7])
  })
  const files = await readZip(buffer)
  expect(files.has('pack.mcmeta')).toBe(true)
  expect([...files.get('data/p/x.bin')!]).toEqual([9, 8, 7])
})

test('readZip 拒绝路径穿越和重名', async () => {
  const traversal = await makeZip({ 'pack.mcmeta': '{}', '../evil.txt': 'x' })
  await expect(readZip(traversal)).rejects.toThrow(/不安全|路径/)
})

test('readZip 拒绝超过单文件和解压总大小上限', async () => {
  const single = await makeZip({ 'pack.mcmeta': '{}', 'big.bin': Buffer.alloc(2 * 1024 * 1024) })
  await expect(readZip(single, { maxEntryBytes: 1024 * 1024, maxTotalBytes: 8 * 1024 * 1024 })).rejects.toThrow(/条目过大/)
  const total = await makeZip({ 'pack.mcmeta': '{}', 'a.bin': Buffer.alloc(700 * 1024), 'b.bin': Buffer.alloc(700 * 1024) })
  await expect(readZip(total, { maxEntryBytes: 1024 * 1024, maxTotalBytes: 1024 * 1024 })).rejects.toThrow(/总大小/)
})

test('readZip 拒绝 Windows 保留名与 ADS 冒号路径', async () => {
  const reserved = await makeZip({ 'pack.mcmeta': '{}', 'data/p/CON.json': '{}' })
  await expect(readZip(reserved)).rejects.toThrow(/不安全|保留/)
  const ads = await makeZip({ 'pack.mcmeta': '{}', 'data/p/a.json:evil': '{}' })
  await expect(readZip(ads)).rejects.toThrow(/不安全|冒号/)
})

test('readZip 对损坏的 ZIP 给出中文错误', async () => {
  await expect(readZip(Buffer.from('not a zip'))).rejects.toThrow(/ZIP/)
})
