import { createId, validateGroup, validateNamespace, validateRecipeName } from './paths'
import type {
  CompileResult,
  RecipeCategory,
  RecipeDraft,
  RecipeIssue,
  RecipeKind
} from './types'
import { getItemInfo, parseItemId } from '../minecraft/items'
import { getVersion } from '../minecraft/versions'

export const SLOT_COUNT = 9

export function recipePathForVersion(recipe: Pick<RecipeDraft, 'namespace' | 'name'>, version: string): string {
  const directory = getVersion(version)?.recipeDir ?? 'recipe'
  return `data/${recipe.namespace}/${directory}/${recipe.name}.json`
}
export const CATEGORIES: Array<{ value: RecipeCategory; label: string; description: string }> = [
  { value: 'misc', label: '杂项', description: '材料、工具、红石元件等未单列的配方' },
  { value: 'building', label: '建筑', description: '木板、楼梯、门等建筑方块' },
  { value: 'redstone', label: '红石', description: '红石灯、活塞、侦测器等红石元件' },
  { value: 'equipment', label: '装备', description: '工具、武器、盔甲等装备' }
]

export const RECIPE_KIND_META: Record<RecipeKind, { label: string; short: string; description: string }> = {
  shaped: {
    label: '有序合成',
    short: '有序',
    description: '材料摆放的位置会影响产物，例如剑、镐和盔甲的合成。'
  },
  shapeless: {
    label: '无序合成',
    short: '无序',
    description: '只看放了哪些材料，不关心位置，例如木板、火把和书与笔。'
  }
}

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

export function slotPosition(index: number): string {
  const row = Math.floor(index / 3)
  const col = index % 3
  return `第 ${row + 1} 行第 ${col + 1} 列`
}

function pushIssue(issues: RecipeIssue[], severity: 'error' | 'warning', code: string, path: string, message: string): void {
  issues.push({ severity, code, path, message })
}

export function compileRecipe(recipe: RecipeDraft, version: string): CompileResult {
  const issues: RecipeIssue[] = []
  const profile = getVersion(version)
  if (!profile) {
    pushIssue(issues, 'error', 'unsupported-version', 'version', `不支持的游戏版本“${version}”，请选择 Java 版 1.13–26.4.1 中的一个正式版。`)
  }

  const namespaceError = validateNamespace(recipe.namespace)
  if (namespaceError) pushIssue(issues, 'error', 'namespace', 'namespace', namespaceError)

  const nameError = validateRecipeName(recipe.name)
  if (nameError) pushIssue(issues, 'error', 'name', 'name', nameError)

  const groupError = validateGroup(recipe.group ?? '')
  if (groupError) pushIssue(issues, 'error', 'group', 'group', groupError)

  if (profile?.supportsCategory && !CATEGORIES.some((item) => item.value === recipe.category)) {
    pushIssue(issues, 'error', 'category', 'category', '请选择有效的配方书分类：建筑、红石、装备或杂项。')
  }
  if (typeof recipe.showNotification !== 'boolean') {
    pushIssue(issues, 'error', 'show-notification', 'show_notification', '“解锁时提示”必须是布尔值。')
  }

  const normalizedSlots: string[] = []
  if (!Array.isArray(recipe.slots) || recipe.slots.length !== SLOT_COUNT) {
    pushIssue(issues, 'error', 'slot-count', 'slots', '工作台必须恰好有 9 个格子（3 行 × 3 列）。')
  } else {
    for (let i = 0; i < SLOT_COUNT; i++) {
      const raw = recipe.slots[i] ?? ''
      if (!raw.trim()) {
        normalizedSlots[i] = ''
        continue
      }
      const parsed = parseItemId(raw)
      if (!parsed.ok) {
        pushIssue(issues, 'error', 'slot-item-format', `slots.${i}`, `工作台${slotPosition(i)}：${parsed.error}`)
        normalizedSlots[i] = ''
        continue
      }
      if (parsed.id === 'minecraft:air') {
        pushIssue(issues, 'error', 'slot-air', `slots.${i}`, `工作台${slotPosition(i)}：空气不能作为合成材料，请留空这个格子。`)
        normalizedSlots[i] = ''
        continue
      }
      if (profile) {
        if (parsed.namespace === 'minecraft') {
          const info = getItemInfo(parsed.id, version)
          if (!info.exists) {
            pushIssue(issues, 'error', 'slot-unknown-vanilla', `slots.${i}`, `工作台${slotPosition(i)}：${parsed.id} 不是 Java ${version} 中存在的原版物品。自定义或模组物品请使用自己的命名空间，例如 mymod:ruby。`)
            normalizedSlots[i] = ''
            continue
          }
        } else {
          pushIssue(issues, 'warning', 'slot-custom-item', `slots.${i}`, `工作台${slotPosition(i)}：${parsed.id} 不在原版物品表中，将按自定义/模组物品原样写入；请确认对应模组或关联数据包已提供它。`)
        }
      }
      normalizedSlots[i] = parsed.id
    }
    if (recipe.slots.every((slot) => typeof slot === 'string' && !slot.trim())) {
      pushIssue(issues, 'error', 'slot-empty', 'slots', '请在工作台的 3×3 格子里至少放入一种材料。')
    }
  }

  let resultId = ''
  let resultMaxStack = 99
  let resultIsCustom = false
  const rawResult = recipe.result ?? ''
  if (!String(rawResult).trim()) {
    pushIssue(issues, 'error', 'result-required', 'result', '请选择或搜索一个产物物品。')
  } else {
    const parsed = parseItemId(rawResult)
    if (!parsed.ok) {
      pushIssue(issues, 'error', 'result-format', 'result', `产物：${parsed.error}`)
    } else if (parsed.id === 'minecraft:air') {
      pushIssue(issues, 'error', 'result-air', 'result', '产物不能是空气，请选择一件真正的物品。')
    } else {
      resultId = parsed.id
      if (profile) {
        if (parsed.namespace === 'minecraft') {
          const info = getItemInfo(parsed.id, version)
          if (!info.exists) {
            pushIssue(issues, 'error', 'result-unknown-vanilla', 'result', `产物：${parsed.id} 不是 Java ${version} 中存在的原版物品。自定义或模组物品请使用自己的命名空间，例如 mymod:ruby。`)
            resultId = ''
          } else {
            resultMaxStack = info.maxStack
          }
        } else {
          resultIsCustom = true
          resultMaxStack = 99
          pushIssue(issues, 'warning', 'result-custom-item', 'result', `产物：${parsed.id} 不在原版物品表中，将按自定义/模组物品原样写入；请确认对应模组或关联数据包已提供它。`)
        }
      }
    }
  }

  if (resultId && profile) {
    const count = recipe.count
    if (typeof count !== 'number' || !Number.isInteger(count) || count < 1 || count > resultMaxStack) {
      const rangeText = resultIsCustom ? '1 至 99（自定义物品无法离线确认堆叠上限，这里按物品堆栈格式上限校验）' : `1 至 ${resultMaxStack}（该物品在 ${version} 中的最大堆叠数）`
      pushIssue(issues, 'error', 'count', 'count', `产物数量请输入 ${rangeText} 之间的整数。`)
    }
  }

  const errors = issues.filter((issue) => issue.severity === 'error')
  const warnings = issues.filter((issue) => issue.severity === 'warning')
  if (errors.length > 0 || !profile) return { json: null, issues, errors, warnings }

  const group = (recipe.group ?? '').trim()
  const common: Record<string, unknown> = {
    type: recipe.kind === 'shaped' ? 'minecraft:crafting_shaped' : 'minecraft:crafting_shapeless'
  }
  if (profile.supportsCategory) common.category = recipe.category
  if (group) common.group = group
  if (profile.supportsShowNotification && recipe.showNotification === false) common.show_notification = false

  const ingredientValue = (id: string) => (profile.ingredientStyle === 'object-v1' ? { item: id } : id)
  const result = profile.resultStyle === 'item-v1'
    ? { item: resultId, count: recipe.count }
    : { id: resultId, count: recipe.count }
  // Result styles are version-specific: <=1.20.4 uses `item`, >=1.20.5 uses `id`.

  let json: Record<string, unknown>
  if (recipe.kind === 'shaped') {
    const rows = [0, 1, 2].map((row) => normalizedSlots.slice(row * 3, row * 3 + 3))
    const usedRows = rows.map((row, index) => (row.some(Boolean) ? index : -1)).filter((index) => index >= 0)
    const usedCols = [0, 1, 2].filter((col) => rows.some((row) => row[col]))
    const firstRow = usedRows[0]
    const lastRow = usedRows[usedRows.length - 1]
    const firstCol = usedCols[0]
    const lastCol = usedCols[usedCols.length - 1]
    const symbols: Record<string, string> = {}
    const key: Record<string, unknown> = {}
    let next = 0
    const pattern: string[] = []
    for (let r = firstRow; r <= lastRow; r++) {
      let line = ''
      for (let c = firstCol; c <= lastCol; c++) {
        const id = rows[r][c]
        if (!id) {
          line += ' '
          continue
        }
        if (!symbols[id]) {
          const symbol = LETTERS[next++]
          symbols[id] = symbol
          key[symbol] = ingredientValue(id)
        }
        line += symbols[id]
      }
      pattern.push(line)
    }
    json = { ...common, pattern, key, result }
  } else {
    const ingredients = normalizedSlots.filter(Boolean).map(ingredientValue)
    json = { ...common, ingredients, result }
  }

  return { json, issues, errors: [], warnings }
}

export type ParseRecipeResult =
  | { ok: true; recipe: RecipeDraft }
  | { ok: false; reason: string }

type IngredientParse = { ok: true; id: string } | { ok: false; reason: string }

function parseEditableIngredient(value: unknown): IngredientParse {
  if (typeof value === 'string') {
    if (value.startsWith('#')) return { ok: false, reason: '材料使用了物品标签，可视化工作台只编辑单个物品' }
    const parsed = parseItemId(value)
    if (!parsed.ok) return { ok: false, reason: '材料物品 ID 不符合格式' }
    if (parsed.id === 'minecraft:air') return { ok: false, reason: '材料包含空气' }
    return { ok: true, id: parsed.id }
  }
  if (Array.isArray(value)) {
    if (value.length === 1) return parseEditableIngredient(value[0])
    return { ok: false, reason: '材料包含多个可替代物品，当前表单只编辑单个物品' }
  }
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>
    if (typeof obj.tag === 'string') return { ok: false, reason: '材料使用了物品标签，可视化工作台只编辑单个物品' }
    if (typeof obj.item === 'string') {
      const parsed = parseItemId(obj.item)
      if (!parsed.ok) return { ok: false, reason: '材料物品 ID 不符合格式' }
      if (parsed.id === 'minecraft:air') return { ok: false, reason: '材料包含空气' }
      return { ok: true, id: parsed.id }
    }
  }
  return { ok: false, reason: '材料结构无法由当前表单表示' }
}

function parseCategory(value: unknown): RecipeCategory {
  return value === 'building' || value === 'redstone' || value === 'equipment' || value === 'misc' ? value : 'misc'
}

export function parseRecipeJson(namespace: string, name: string, value: unknown, version: string): ParseRecipeResult {
  const nsError = validateNamespace(namespace)
  if (nsError) return { ok: false, reason: '命名空间不符合命名规则' }
  const nameError = validateRecipeName(name)
  if (nameError) return { ok: false, reason: '配方路径不符合命名规则' }
  const profile = getVersion(version)
  if (!profile) return { ok: false, reason: '未知的游戏版本' }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { ok: false, reason: 'JSON 根节点不是对象' }
  // Legacy packs may use the old `item` result key; the profile decides generated output, not parse tolerance.
  const obj = value as Record<string, unknown>
  const type = obj.type
  const kind: RecipeKind | null =
    type === 'minecraft:crafting_shaped' || type === 'crafting_shaped' ? 'shaped'
      : type === 'minecraft:crafting_shapeless' || type === 'crafting_shapeless' ? 'shapeless'
        : null
  if (!kind) return { ok: false, reason: `暂不支持在可视化工作台编辑此配方类型（${typeof type === 'string' ? type : '缺少 type'}），已原样保留` }

  const result = obj.result
  if (!result || typeof result !== 'object' || Array.isArray(result)) return { ok: false, reason: '结果结构无法由当前表单表示' }
  const resultObj = result as Record<string, unknown>
  const resultId = typeof resultObj.id === 'string' ? resultObj.id : typeof resultObj.item === 'string' ? resultObj.item : null
  if (!resultId) return { ok: false, reason: '结果缺少 id/item 字段，已原样保留' }
  const parsedResult = parseItemId(resultId)
  if (!parsedResult.ok) return { ok: false, reason: '结果物品 ID 不符合格式' }
  if (parsedResult.id === 'minecraft:air') return { ok: false, reason: '结果物品是空气' }
  const count = resultObj.count === undefined ? 1 : resultObj.count
  if (typeof count !== 'number' || !Number.isInteger(count) || count < 1) return { ok: false, reason: '结果数量不是正整数' }

  const common = {
    id: createId('recipe'),
    namespace,
    name,
    kind,
    result: parsedResult.id,
    count,
    group: typeof obj.group === 'string' ? obj.group : '',
    category: profile.supportsCategory ? parseCategory(obj.category) : 'misc' as RecipeCategory,
    showNotification: profile.supportsShowNotification ? obj.show_notification !== false : true,
    sourcePath: recipePathForVersion({ namespace, name }, version)
  }
  const slots = Array<string>(SLOT_COUNT).fill('')

  if (kind === 'shaped') {
    if (!Array.isArray(obj.pattern) || obj.pattern.length < 1 || obj.pattern.length > 3) return { ok: false, reason: 'pattern 不是 1～3 行' }
    if (!obj.key || typeof obj.key !== 'object' || Array.isArray(obj.key)) return { ok: false, reason: '缺少 key 材料映射' }
    const key = obj.key as Record<string, unknown>
    const resolved = new Map<string, IngredientParse>()
    for (let r = 0; r < obj.pattern.length; r++) {
      const row = obj.pattern[r]
      if (typeof row !== 'string' || row.length < 1 || row.length > 3) return { ok: false, reason: 'pattern 的每一行必须是 1～3 个字符' }
      for (let c = 0; c < row.length; c++) {
        const symbol = row[c]
        if (symbol === ' ') continue
        if (!Object.prototype.hasOwnProperty.call(key, symbol)) return { ok: false, reason: `pattern 使用了 key 中不存在的符号“${symbol}”` }
        let parsed = resolved.get(symbol)
        if (!parsed) {
          parsed = parseEditableIngredient(key[symbol])
          resolved.set(symbol, parsed)
        }
        if (!parsed.ok) return { ok: false, reason: parsed.reason }
        slots[r * 3 + c] = parsed.id
      }
    }
    if (!slots.some(Boolean)) return { ok: false, reason: 'pattern 中没有可编辑的材料' }
    return { ok: true, recipe: { ...common, slots } }
  }

  if (!Array.isArray(obj.ingredients) || obj.ingredients.length < 1 || obj.ingredients.length > 9) {
    return { ok: false, reason: 'ingredients 不是 1～9 个材料' }
  }
  for (let i = 0; i < obj.ingredients.length; i++) {
    const parsed = parseEditableIngredient(obj.ingredients[i])
    if (!parsed.ok) return { ok: false, reason: parsed.reason }
    slots[i] = parsed.id
  }
  return { ok: true, recipe: { ...common, slots } }
}
