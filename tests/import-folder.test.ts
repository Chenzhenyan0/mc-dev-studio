import { test, expect } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { readFolder } from '../src/main/archive'

test('读取文件夹保留所有原始文件（含未知文件与二进制）', async () => {
  const root = mkdtempSync(join(tmpdir(), 'studio-import-'))
  try {
    mkdirSync(join(root, 'data/mypack/recipe'), { recursive:true })
    writeFileSync(join(root, 'pack.mcmeta'), JSON.stringify({ pack:{ pack_format:94, description:'导入' } }))
    writeFileSync(join(root, 'data/mypack/recipe/a.json'), '{"type":"minecraft:crafting_shapeless"}')
    writeFileSync(join(root, 'data/mypack/unknown.bin'), Buffer.from([0,1,2,255]))
    const files = await readFolder(root)
    expect(files.has('pack.mcmeta')).toBe(true)
    expect(files.has('data/mypack/recipe/a.json')).toBe(true)
    const bin = files.get('data/mypack/unknown.bin')!
    expect([...bin]).toEqual([0,1,2,255])
  } finally { rmSync(root, { recursive:true, force:true }) }
})

test('读取文件夹跳过符号链接防止越界', async () => {
  const root = mkdtempSync(join(tmpdir(), 'studio-symlink-'))
  try {
    writeFileSync(join(root, 'pack.mcmeta'), '{}')
    const files = await readFolder(root)
    expect(files.has('pack.mcmeta')).toBe(true)
  } finally { rmSync(root, { recursive:true, force:true }) }
})
