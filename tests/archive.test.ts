import { expect, test } from 'vitest'
import { safeJoin, readPackMeta, detectVersion } from '../src/main/archive'

test('safeJoin 拒绝路径穿越', () => {
  expect(() => safeJoin('C:/root', '../evil.txt')).toThrow()
  expect(() => safeJoin('C:/root', 'a/../../evil.txt')).toThrow()
  expect(safeJoin('C:/root', 'data/ok.json')).toMatch(/data[\\/]ok\.json$/)
})

test('读取 pack.mcmeta 并识别数据包格式号', () => {
  const meta = readPackMeta(JSON.stringify({ pack:{ description:'x', pack_format:94, min_format:[94,1], max_format:[94,1] } }))
  expect(meta.pack_format).toBe(94)
  expect(meta.description).toBe('x')
})

test('旧格式 supported_formats 也能读取', () => {
  const meta = readPackMeta(JSON.stringify({ pack:{ description:'y', pack_format:48 } }))
  expect(meta.pack_format).toBe(48)
})

test('损坏的 pack.mcmeta 给出中文错误', () => {
  expect(() => readPackMeta('{ not json')).toThrow(/pack\.mcmeta/)
  expect(() => readPackMeta('{"pack":{}}')).toThrow(/pack_format/)
})

test('按格式号反查可能的游戏版本', () => {
  expect(detectVersion(94)).toContain('1.21.11')
  expect(detectVersion(48)).toEqual(expect.arrayContaining(['1.21','1.21.1']))
})
