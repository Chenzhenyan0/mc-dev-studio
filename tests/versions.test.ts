import { expect, test } from 'vitest'
import { compile, sample } from '../src/core/recipe'
import { formatOf, versions, stack } from '../src/core/versions'

test('十二个正式版的数据包格式号与官方一致', () => {
  const map = Object.fromEntries(versions.map(v => [v.id, v.format]))
  expect(map).toMatchObject({
    '1.21':'48','1.21.1':'48','1.21.2':'57','1.21.3':'57','1.21.4':'61',
    '1.21.5':'71','1.21.6':'80','1.21.7':'81','1.21.8':'81',
    '1.21.9':'88.0','1.21.10':'88.0','1.21.11':'94.1'
  })
})

test('格式号主次拆分正确', () => {
  expect(formatOf('1.21.1')).toEqual({ major:48, minor:undefined })
  expect(formatOf('1.21.9')).toEqual({ major:88, minor:0 })
  expect(formatOf('1.21.11')).toEqual({ major:94, minor:1 })
})

test('同一配方在 48 与 57 输出不同材料结构', () => {
  const d = { ...sample(), slots:['stick','','','','','','','',''] }
  expect((compile(d,'1.21.1').json as any).ingredients[0]).toEqual({ item:'minecraft:stick' })
  expect((compile(d,'1.21.2').json as any).ingredients[0]).toBe('minecraft:stick')
})

test('中文错误提示覆盖命名空间、配方名、产物与数量', () => {
  const cases = [
    [{ namespace:'Bad' }, /命名空间/],
    [{ name:'a//b' }, /配方名/],
    [{ result:'nonexistent' }, /产物/],
    [{ result:'diamond_sword', count:999 }, /数量/]
  ] as const
  for (const [patch, re] of cases) {
    const { json, errors } = compile({ ...sample(), ...patch }, '1.21.11')
    expect(json).toBeNull()
    expect(errors.join('')).toMatch(re)
  }
})

test('未知版本给出中文提示', () => {
  const { json, errors } = compile(sample(), '1.20.9')
  expect(json).toBeNull()
  expect(errors.join('')).toMatch(/版本/)
})

test('堆叠上限随版本变化', () => {
  expect(stack('diamond_sword','1.21.11')).toBe(1)
  expect(stack('oak_log','1.21.11')).toBe(64)
})
