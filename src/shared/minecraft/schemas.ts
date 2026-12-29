import Ajv, { type ErrorObject, type ValidateFunction } from 'ajv'
import { getVersion } from '../minecraft/versions'

const ajv = new Ajv({ allErrors: true, strict: false })

const ITEM_ID = '^#?[a-z0-9_.-]+:[a-z0-9_./-]+$'
const RESULT_ID = '^[a-z0-9_.-]+:[a-z0-9_./-]+$'

const shared = {
  type: 'object',
  additionalProperties: false,
  properties: {
    type: { type: 'string' },
    category: { type: 'string', enum: ['building', 'redstone', 'equipment', 'misc'] },
    group: { type: 'string', maxLength: 128 },
    show_notification: { type: 'boolean' }
  }
}

function ingredientSchema(legacy: boolean): Record<string, unknown> {
  if (legacy) {
    return {
      oneOf: [
        { $ref: '#/definitions/ingredientValue' },
        { type: 'array', minItems: 1, items: { $ref: '#/definitions/ingredientValue' } }
      ]
    }
  }
  return {
    definitions: {},
    oneOf: [
      { type: 'string', pattern: ITEM_ID },
      { type: 'array', minItems: 1, items: { type: 'string', pattern: RESULT_ID } }
    ]
  }
}

function resultSchema(): Record<string, unknown> {
  return {
    type: 'object',
    additionalProperties: false,
    required: ['id', 'count'],
    properties: {
      id: { type: 'string', pattern: RESULT_ID, not: { const: 'minecraft:air' } },
      count: { type: 'integer', minimum: 1, maximum: 99 }
    }
  }
}

function buildRecipeSchema(kind: 'shaped' | 'shapeless', legacy: boolean): Record<string, unknown> {
  const base: Record<string, unknown> = {
    $schema: 'http://json-schema.org/draft-07/schema#',
    $id: `mcdev.recipe.${kind}.${legacy ? 'legacy' : 'modern'}.json`,
    ...shared,
    required: ['type', 'category', 'result', kind === 'shaped' ? 'pattern' : 'ingredients'],
    properties: {
      ...shared.properties,
      type: { const: kind === 'shaped' ? 'minecraft:crafting_shaped' : 'minecraft:crafting_shapeless' },
      result: resultSchema()
    }
  }
  if (legacy) {
    base.definitions = {
      itemId: { type: 'string', pattern: ITEM_ID, not: { const: 'minecraft:air' } },
      tagId: { type: 'string', pattern: '^#[a-z0-9_.-]+:[a-z0-9_./-]+$' },
      ingredientValue: {
        oneOf: [
          { type: 'object', additionalProperties: false, required: ['item'], properties: { item: { $ref: '#/definitions/itemId' } } },
          { type: 'object', additionalProperties: false, required: ['tag'], properties: { tag: { $ref: '#/definitions/tagId' } } }
        ]
      }
    }
  }
  if (kind === 'shaped') {
    ;(base.properties as Record<string, unknown>).pattern = {
      type: 'array',
      minItems: 1,
      maxItems: 3,
      items: { type: 'string', minLength: 1, maxLength: 3 }
    }
    ;(base.properties as Record<string, unknown>).key = {
      type: 'object',
      minProperties: 1,
      additionalProperties: ingredientSchema(legacy)
    }
  } else {
    ;(base.properties as Record<string, unknown>).ingredients = {
      type: 'array',
      minItems: 1,
      maxItems: 9,
      items: ingredientSchema(legacy)
    }
  }
  return base
}

const validators = new Map<string, ValidateFunction>()
const packValidators = new Map<string, ValidateFunction>()

function recipeValidator(legacy: boolean, kind: 'shaped' | 'shapeless'): ValidateFunction {
  const key = `${kind}:${legacy ? 'legacy' : 'modern'}`
  let validator = validators.get(key)
  if (!validator) {
    validator = ajv.compile(buildRecipeSchema(kind, legacy))
    validators.set(key, validator)
  }
  return validator
}

function packValidator(style: 'pack_format' | 'range'): ValidateFunction {
  let validator = packValidators.get(style)
  if (!validator) {
    const formatValue = { type: 'integer', minimum: 0 }
    const props: Record<string, unknown> = {
      description: { type: 'string' },
      pack_format: formatValue
    }
    if (style === 'range') {
      const tuple = { type: 'array', minItems: 2, maxItems: 2, items: formatValue }
      props.min_format = tuple
      props.max_format = tuple
    }
    validator = ajv.compile({
      $schema: 'http://json-schema.org/draft-07/schema#',
      $id: `mcdev.packmeta.${style}.json`,
      type: 'object',
      additionalProperties: false,
      required: ['pack'],
      properties: {
        pack: {
          type: 'object',
          additionalProperties: false,
          required: style === 'range' ? ['description', 'min_format', 'max_format'] : ['description', 'pack_format'],
          properties: props
        }
      }
    })
    packValidators.set(style, validator)
  }
  return validator
}

function describeAjvError(error: ErrorObject): string {
  const path = error.instancePath ? error.instancePath.replace(/^\//, '').replace(/\//g, '.') : '根节点'
  if (error.keyword === 'additionalProperties') return `${path} 含有不允许的字段 ${String((error.params as { additionalProperty?: string }).additionalProperty ?? '')}`
  if (error.keyword === 'required') return `${path} 缺少必填字段 ${String((error.params as { missingProperty?: string }).missingProperty ?? '')}`
  if (error.keyword === 'const') return `${path} 的值必须是 ${String((error.params as { allowedValue?: unknown }).allowedValue)}`
  if (error.keyword === 'enum') return `${path} 不在允许的取值中`
  if (error.keyword === 'oneOf') return `${path || '根节点'} 的结构不符合预期`
  return `${path} ${error.message ?? '格式不符合 Schema'}`
}

export function formatSchemaErrors(errors: ErrorObject[] | null | undefined): string[] {
  return (errors ?? []).map(describeAjvError)
}

export function validateRecipeAgainstSchema(json: unknown, version: string): { valid: boolean; errors: string[] } {
  const profile = getVersion(version)
  if (!profile) return { valid: false, errors: [`不支持的版本：${version}`] }
  if (!json || typeof json !== 'object') return { valid: false, errors: ['配方不是对象'] }
  const type = (json as Record<string, unknown>).type
  const kind = type === 'minecraft:crafting_shaped' ? 'shaped' : type === 'minecraft:crafting_shapeless' ? 'shapeless' : null
  if (!kind) return { valid: false, errors: ['未知的配方类型'] }
  const validate = recipeValidator(profile.ingredientStyle === 'object-v1', kind)
  const valid = validate(json) as boolean
  return { valid, errors: valid ? [] : formatSchemaErrors(validate.errors) }
}

export function validatePackMetaAgainstSchema(json: unknown, version: string): { valid: boolean; errors: string[] } {
  const profile = getVersion(version)
  if (!profile) return { valid: false, errors: [`不支持的版本：${version}`] }
  const validate = packValidator(profile.packMetaStyle)
  const valid = validate(json) as boolean
  return { valid, errors: valid ? [] : formatSchemaErrors(validate.errors) }
}
