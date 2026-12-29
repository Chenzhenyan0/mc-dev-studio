import { expect, test } from 'vitest'
import { searchItems } from '../src/core/versions'

test('按中文名搜索物品', () => {
  const r = searchItems('钻石', '1.21.11')
  expect(r.some(x => x.id === 'minecraft:diamond')).toBe(true)
  expect(r[0].label).toContain('钻石')
})

test('按英文 ID 搜索并限制条数', () => {
  const r = searchItems('oak', '1.21.11', 5)
  expect(r.length).toBeLessThanOrEqual(5)
  expect(r.every(x => x.id.includes('oak'))).toBe(true)
})

test('只返回该版本存在的物品', () => {
  expect(searchItems('copper_sword', '1.21.8').length).toBe(0)
  expect(searchItems('copper_sword', '1.21.11').length).toBeGreaterThan(0)
})
