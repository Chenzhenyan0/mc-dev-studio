import { expect, test } from 'vitest'
import {
  buildPackMetaRecord,
  detectCompatibleVersions,
  flattenDescription,
  packMetaFormatText,
  parsePackMetaText
} from '../src/shared/minecraft/packmeta'
import { validatePackMetaAgainstSchema } from '../src/shared/minecraft/schemas'
import { VERSIONS, packFormatLabel, requireVersion } from '../src/shared/minecraft/versions'

test('全版本档案覆盖 Java 1.13–26.4.1 共 53 个正式版，并与官方格式一致', () => {
  expect(VERSIONS).toHaveLength(53)
  expect(VERSIONS[0].id).toBe('1.13')
  expect(VERSIONS.at(-1)?.id).toBe('26.4.1')
  const expected = {
    '1.13': [4, 0], '1.14.4': [4, 0], '1.15': [5, 0], '1.16.5': [6, 0],
    '1.17': [7, 0], '1.18.2': [9, 0], '1.20.4': [26, 0], '1.20.5': [41, 0],
    '1.21.1': [48, 0], '1.21.4': [61, 0], '1.21.11': [94, 1], '26.2': [107, 1], '26.4.1': [129, 0]
  } as const
  for (const [id, pack] of Object.entries(expected)) {
    const profile = requireVersion(id)
    expect([profile.pack.major, profile.pack.minor], id).toEqual([...pack])
  }
  expect(packFormatLabel(requireVersion('1.21.1'))).toBe('48')
  expect(packFormatLabel(requireVersion('1.21.9'))).toBe('88.0')
  expect(packFormatLabel(requireVersion('1.21.11'))).toBe('94.1')
  expect(packFormatLabel(requireVersion('26.4.1'))).toBe('129.0')
})

test('旧版本 pack.mcmeta 写 pack_format 整数', () => {
  expect(buildPackMetaRecord('1.21.1', '我的数据包')).toEqual({ pack: { description: '我的数据包', pack_format: 48 } })
  expect(validatePackMetaAgainstSchema(buildPackMetaRecord('1.21.1', 'x'), '1.21.1').valid).toBe(true)
})

test('1.21.9+ pack.mcmeta 写 min_format / max_format 数组', () => {
  expect(buildPackMetaRecord('1.21.11', '紫晶工坊')).toEqual({
    pack: { description: '紫晶工坊', pack_format: 94, min_format: [94, 1], max_format: [94, 1] }
  })
  expect(validatePackMetaAgainstSchema(buildPackMetaRecord('1.21.11', 'x'), '1.21.11').valid).toBe(true)
  expect(validatePackMetaAgainstSchema(buildPackMetaRecord('1.21.9', 'x'), '1.21.9').valid).toBe(true)
})

test('读取带 BOM 的 pack.mcmeta 与文本组件描述', () => {
  const meta = parsePackMetaText('\uFEFF' + JSON.stringify({ pack: { pack_format: 94, description: { text: '紫晶', extra: [{ text: '工坊' }] } } }))
  expect(meta.packFormat).toBe(94)
  expect(meta.description).toBe('紫晶工坊')
})

test('读取现代 min/max 并反查兼容版本（88.0 对应两个正式版）', () => {
  const meta = parsePackMetaText(JSON.stringify({ pack: { pack_format: 88, min_format: [88, 0], max_format: [88, 0], description: 'x' } }))
  expect(detectCompatibleVersions(meta)).toEqual(['1.21.9', '1.21.10'])
  expect(packMetaFormatText(meta)).toBe('88.0')
})

test('48 格式可兼容 1.21 与 1.21.1', () => {
  const meta = parsePackMetaText(JSON.stringify({ pack: { pack_format: 48, description: 'x' } }))
  expect(detectCompatibleVersions(meta)).toEqual(['1.21', '1.21.1'])
})

test('读取 supported_formats 兼容范围（Wiki 的旧写法示例）', () => {
  const meta = parsePackMetaText(JSON.stringify({ pack: { pack_format: 81, supported_formats: [0, 81], description: 'x' } }))
  expect(meta.minFormat?.major).toBe(0)
  expect(meta.maxFormat?.major).toBe(81)
  const versions = detectCompatibleVersions(meta)
  expect(versions).toContain('1.13')
  expect(versions).toContain('1.21.8')
  expect(versions).not.toContain('1.21.9')
})

test.each([
  ['{ bad', /JSON/],
  ['{}', /pack/],
  ['{"pack":{}}', /pack_format|min_format/],
  ['{"pack":{"pack_format":"48"}}', /整数/],
  ['{"pack":{"pack_format":1,"min_format":[2,0],"max_format":[1,0]}}', /min_format/]
])('损坏或不合法的 pack.mcmeta 给出中文错误 %#', (text, pattern) => {
  expect(() => parsePackMetaText(text)).toThrow(pattern)
})

test('文本组件扁平化对无效结构安全返回空串', () => {
  expect(flattenDescription('hello')).toBe('hello')
  expect(flattenDescription([{ text: 'a' }, 'b'])).toBe('ab')
  expect(flattenDescription({})).toBe('')
  expect(flattenDescription(null)).toBe('')
})
