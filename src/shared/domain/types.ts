export type RecipeKind = 'shaped' | 'shapeless'

export type RecipeCategory = 'building' | 'redstone' | 'equipment' | 'misc'

export interface RecipeDraft {
  id: string
  namespace: string
  name: string
  kind: RecipeKind
  /** 9 cells, row-major. Empty string means the cell is empty. */
  slots: string[]
  result: string
  count: number
  group: string
  category: RecipeCategory
  showNotification: boolean
  /** Original data-pack path when this draft came from an imported recipe. */
  sourcePath?: string
}

export interface FormatTuple {
  major: number
  minor?: number
}

export interface ImportedMeta {
  packFormat?: number
  minFormat?: FormatTuple
  maxFormat?: FormatTuple
  description: string
}

export interface ImportSkip {
  path: string
  reason: string
}

export interface ImportedPack {
  sourcePath: string
  sourceName: string
  meta: ImportedMeta
  /** Paths that were parsed into editable recipes and are regenerated on export. */
  ownedRecipePaths: string[]
  /** All original files, base64 encoded, for lossless preservation on save-as/export. */
  files: Record<string, string>
  skipped: ImportSkip[]
}

export interface Project {
  format: 'mc-dev-studio-project'
  schemaVersion: 1
  name: string
  description: string
  version: string
  namespaces: string[]
  recipes: RecipeDraft[]
  imported?: ImportedPack
}

export type IssueSeverity = 'error' | 'warning'

export interface ProjectIssue {
  severity: IssueSeverity
  code: string
  /** Field path relative to the project (recipe fields use the `recipe.` prefix). */
  path: string
  message: string
  recipeId?: string
}

export interface RecipeIssue {
  severity: IssueSeverity
  code: string
  path: string
  message: string
}

export type CompiledRecipe = Record<string, unknown>

export interface CompileResult {
  json: CompiledRecipe | null
  issues: RecipeIssue[]
  errors: RecipeIssue[]
  warnings: RecipeIssue[]
}

export interface ProjectValidation {
  issues: ProjectIssue[]
  errors: ProjectIssue[]
  warnings: ProjectIssue[]
  recipeIssues: Record<string, ProjectIssue[]>
}

export interface PackMetaFile {
  pack: {
    description: string
    pack_format: number
    min_format?: [number, number]
    max_format?: [number, number]
  }
}
