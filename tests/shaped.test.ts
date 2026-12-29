import { expect, test } from 'vitest'
import { compile, type Draft } from '../src/core/recipe'

const shaped = (slots:string[], extra:Partial<Draft> = {}):Draft => ({
  namespace:'workshop', name:'sword', kind:'shaped', slots, result:'diamond_sword', count:1, ...extra
})

test('有序合成裁剪外框并生成 pattern 与 key', () => {
  const slots = ['diamond','diamond','diamond','','stick','','','stick','']
  const { json, errors } = compile(shaped(slots), '1.21.11')
  expect(errors).toEqual([])
  expect(json).toEqual({
    type:'minecraft:crafting_shaped',
    pattern:['AAA',' B ',' B '],
    key:{ A:'minecraft:diamond', B:'minecraft:stick' },
    result:{ id:'minecraft:diamond_sword', count:1 }
  })
})

test('有序合成保留行内中间空格', () => {
  const slots = ['diamond','','diamond','','','','','','']
  const { json } = compile(shaped(slots), '1.21.11')
  expect(json).toMatchObject({ pattern:['A A'], key:{ A:'minecraft:diamond' } })
})

test('有序合成材料超过三种符号时用不同字母', () => {
  const slots = ['diamond','emerald','gold_ingot','','','','','','']
  const { json } = compile(shaped(slots), '1.21.11')
  expect(json).toMatchObject({ pattern:['ABC'] })
  expect(Object.values((json as any).key).sort()).toEqual(['minecraft:diamond','minecraft:emerald','minecraft:gold_ingot'])
})

test('有序合成在 1.21.1 使用对象材料', () => {
  const { json } = compile(shaped(['diamond','','','','','','','','']), '1.21.1')
  expect((json as any).key.A).toEqual({ item:'minecraft:diamond' })
})

test('有序合成空工作台报错', () => {
  const { json, errors } = compile(shaped(Array(9).fill('')), '1.21.11')
  expect(json).toBeNull()
  expect(errors.length).toBeGreaterThan(0)
})
