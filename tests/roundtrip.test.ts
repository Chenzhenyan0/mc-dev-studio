import { test, expect } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { readFolder, readPackMeta } from '../src/main/archive'
import { buildPack, assertSafeTarget } from '../src/main/pack'

// 无损往返：导入含未知文件与二进制的数据包，另存后原始文件逐字节保留，编辑的配方以新内容为准。
test('导入后另存不丢失未知文件，且覆盖已编辑配方', async () => {
  const src = mkdtempSync(join(tmpdir(), 'studio-src-'))
  const dst = mkdtempSync(join(tmpdir(), 'studio-dst-'))
  try {
    mkdirSync(join(src, 'data/mypack/recipe'), { recursive:true })
    mkdirSync(join(src, 'data/mypack/function'), { recursive:true })
    writeFileSync(join(src, 'pack.mcmeta'), JSON.stringify({ pack:{ pack_format:94, description:'原包' } }))
    writeFileSync(join(src, 'data/mypack/recipe/old.json'), JSON.stringify({ type:'minecraft:crafting_shapeless', ingredients:['minecraft:stick'], result:{ id:'minecraft:torch', count:1 } }))
    const unknown = Buffer.from([0,1,2,3,255,254])
    writeFileSync(join(src, 'data/mypack/function/unknown.bin'), unknown)
    writeFileSync(join(src, 'data/mypack/function/tick.mcfunction'), 'say hi\n')

    const files = await readFolder(src)
    expect(readPackMeta(files.get('pack.mcmeta')!.toString('utf8')).pack_format).toBe(94)

    // 用户编辑 old.json 的产物数量
    const edited = { namespace:'mypack', name:'old', kind:'shapeless' as const,
      slots:['stick','','','','','','','',''], result:'torch', count:8 }
    const out = buildPack({ version:'1.21.11', description:'新包', recipes:[edited] })
    // 合并原始文件（模拟主进程 saveAs 的 base64 合并）
    for (const [rel, buf] of files) if (!out.has(rel)) out.set(rel, buf)

    const target = join(dst, '另存 包')
    assertSafeTarget(target, existsSync)
    for (const [rel, buf] of out) {
      const full = join(target, rel)
      mkdirSync(dirname(full), { recursive:true })
      writeFileSync(full, buf)
    }

    // 未知二进制逐字节保留
    expect([...readFileSync(join(target, 'data/mypack/function/unknown.bin'))]).toEqual([...unknown])
    // mcfunction 保留
    expect(readFileSync(join(target, 'data/mypack/function/tick.mcfunction'), 'utf8')).toBe('say hi\n')
    // 编辑的配方被覆盖为新数量
    const recipe = JSON.parse(readFileSync(join(target, 'data/mypack/recipe/old.json'), 'utf8'))
    expect(recipe.result.count).toBe(8)
    // pack.mcmeta 更新为新描述
    expect(JSON.parse(readFileSync(join(target, 'pack.mcmeta'), 'utf8')).pack.description).toBe('新包')
  } finally {
    rmSync(src, { recursive:true, force:true })
    rmSync(dst, { recursive:true, force:true })
  }
})
