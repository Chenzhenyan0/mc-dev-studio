import { expect, test } from 'vitest'
import * as engine from '../src/core/recipe'

const base = {
  namespace: 'workshop', name: 'tools/spare', kind: 'shapeless' as const,
  slots: ['stick','minecraft:stick','','','','','','',''], result:'oak_log', count:2
}
test('无序保留重复材料并补全默认命名空间', () => {
  expect(engine.compile(base, '1.21.11')).toEqual({errors:[], json:{
    type:'minecraft:crafting_shapeless',ingredients:['minecraft:stick','minecraft:stick'],result:{id:'minecraft:oak_log',count:2}
  }})
})
test('1.21.1 使用对象，1.21.2 起使用字符串', () => {
  expect(engine.compile(base,'1.21.1').json).toMatchObject({ingredients:[{item:'minecraft:stick'},{item:'minecraft:stick'}]})
  expect(engine.compile(base,'1.21.2').json).toMatchObject({ingredients:['minecraft:stick','minecraft:stick']})
})
test.each([
  {slots:Array(9).fill('')}, {slots:['air', ...Array(8).fill('')]}, {count:0}, {count:1.5},
  {result:'diamond_sword'}, {result:'stonez'}, {result:'minecraft:air'}, {namespace:'Mine'},
  {name:'../a'}, {name:'a/CON'}, {name:'a//b'}, {name:'a./test'}
])('非法数据不得生成可导出对象 %j', patch=>{
  const {json,errors} = engine.compile({...base,...patch},'1.21.11')
  expect(json).toBeNull()
  expect(errors.join('')).toMatch(/[\u4e00-\u9fa5]/)
})
test('拒绝未知版本及当时不存在的物品',()=>{
  expect(engine.compile(base,'1.22').json).toBeNull()
  expect(engine.compile({...base,result:'copper_sword',count:1},'1.21.8').json).toBeNull()
})
