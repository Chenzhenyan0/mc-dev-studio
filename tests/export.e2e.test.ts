import { test, expect } from 'vitest'
import { mkdtempSync, readFileSync, rmSync, existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { buildPack, assertSafeTarget } from '../src/main/pack'
import { sample } from '../src/core/recipe'

// 真实写盘回读：验证中文/空格目录、pack.mcmeta 根位置与配方文件可解析。
test('导出到含中文和空格的目录并回读', () => {
  const base = mkdtempSync(join(tmpdir(), 'studio-导出-'))
  try {
    const target = join(base, '我的 数据包')
    assertSafeTarget(target, existsSync)
    const files = buildPack({ version:'1.21.11', description:'中文 描述', recipes:[sample()] })
    // 模拟主进程写盘
    const { mkdirSync, writeFileSync } = require('node:fs')
    const { dirname } = require('node:path')
    for (const [rel, buf] of files) {
      const full = join(target, rel)
      mkdirSync(dirname(full), { recursive:true })
      writeFileSync(full, buf)
    }
    expect(existsSync(join(target, 'pack.mcmeta'))).toBe(true)
    const meta = JSON.parse(readFileSync(join(target, 'pack.mcmeta'), 'utf8'))
    expect(meta.pack.pack_format).toBe(94)
    expect(meta.pack.description).toBe('中文 描述')
    const recipePath = join(target, 'data/workshop/recipe/amethyst_gift.json')
    expect(existsSync(recipePath)).toBe(true)
    const recipe = JSON.parse(readFileSync(recipePath, 'utf8'))
    expect(recipe.result.id).toBe('minecraft:golden_apple')
    expect(readdirSync(join(target, 'data/workshop/recipe')).length).toBe(1)
  } finally {
    rmSync(base, { recursive:true, force:true })
  }
})
