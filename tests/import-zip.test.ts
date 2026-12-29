import { test, expect } from 'vitest'
import JSZip from 'jszip'
import { readZip } from '../src/main/archive'

async function makeZip(entries:Record<string,string|Buffer>) {
  const zip = new JSZip()
  for (const [name, data] of Object.entries(entries)) zip.file(name, data)
  return zip.generateAsync({ type:'nodebuffer' })
}

test('读取 ZIP 保留文件内容', async () => {
  const buf = await makeZip({
    'pack.mcmeta': JSON.stringify({ pack:{ pack_format:94, description:'z' } }),
    'data/p/recipe/a.json': '{"type":"minecraft:crafting_shaped"}',
    'data/p/x.bin': Buffer.from([9,8,7])
  })
  const files = await readZip(buf)
  expect(files.has('pack.mcmeta')).toBe(true)
  expect([...files.get('data/p/x.bin')!]).toEqual([9,8,7])
})

test('拒绝路径穿越的 ZIP 条目', async () => {
  const buf = await makeZip({ 'pack.mcmeta':'{}', '../evil.txt':'x' })
  // 无论 yauzl 在解析阶段直接拒绝还是走到条目校验，都必须 reject，不能静默接受越界路径。
  await expect(readZip(buf)).rejects.toThrow()
})

test('拒绝超过大小上限的 ZIP', async () => {
  const big = Buffer.alloc(2 * 1024 * 1024)
  const buf = await makeZip({ 'pack.mcmeta':'{}', 'big.bin': big })
  await expect(readZip(buf, { maxTotalBytes: 1024 * 1024 })).rejects.toThrow(/过大|上限/)
})
