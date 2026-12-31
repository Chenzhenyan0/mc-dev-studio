import type { VersionProfile } from '../../minecraft/versions'

/** 保留表单原始字符串，未填完的表单也能保存；导出只使用通过校验的编译结果。 */
export interface LabDraft {
  id: string
  kind: string
  namespace: string
  name: string
  values: Record<string, string>
}

export interface LabField {
  key: string
  label: string
  initial: string
  hint?: string
  options?: { value: string; label: string }[]
  /** 引用同一个数据包的资源 ID 时，命名空间变更需同步。 */
  reference?: boolean
}

export interface LabFile {
  /** 数据命名空间下的相对目录，由程序固定，不接受用户输入。 */
  directory: string
  json: Record<string, unknown>
}

export interface LabTemplate {
  kind: string
  group: '配方' | '世界生成' | '装备与交易' | '环境'
  title: string
  summary: string
  /** 标注本模板实际支持的版本区间，并非特性加入游戏的时间。 */
  versions: string
  supports: (version: VersionProfile) => boolean
  fields: LabField[]
  /** 操作说明、游戏验证步骤，以及未自动生成的外部依赖。 */
  guide: string[]
  build: (draft: LabDraft, version: VersionProfile) => LabFile[]
}
