import type { Project } from './domain/types'

export const IPC = {
  importDataPack: 'studio:import-data-pack',
  exportFolder: 'studio:export-folder',
  exportZip: 'studio:export-zip',
  saveProject: 'studio:save-project',
  openProject: 'studio:open-project',
  revealPath: 'studio:reveal-path',
  appInfo: 'studio:app-info',
  assetsLoad: 'studio:assets-load',
  assetsChoose: 'studio:assets-choose',
  assetsCopyTexture: 'studio:assets-copy-texture',
  moduleExportFolder: 'studio:module-export-folder',
  moduleExportZip: 'studio:module-export-zip',
  pickPng: 'studio:pick-png'
} as const

export type ModuleBundleKind = 'resourcepack' | 'plugin' | 'mod'

export interface ModuleExportRequest {
  kind: ModuleBundleKind
  payload: unknown
  folderName: string
}

export interface ModuleExportSuccess {
  ok: true
  path: string
  fileCount: number
}

export type ModuleExportResult = ModuleExportSuccess | Failure

export interface PickedPng {
  ok: true
  base64: string
  width: number
  height: number
  fileName: string
}

export type PickPngResult = PickedPng | Failure

export interface VanillaAssetInfo {
  available: boolean
  requestedVersion: string
  assetVersion?: string
  jarPath?: string
  itemTextures?: number
  blockTextures?: number
  error?: string
}

export type AssetLoadResult = ({ ok: true } & VanillaAssetInfo) | Failure

export interface CopyTextureSuccess {
  ok: true
  base64: string
  texturePath: string
  width: number
  height: number
}

export type CopyTextureResult = CopyTextureSuccess | Failure

export type Failure = { ok: false; canceled?: boolean; error?: string }

export interface ExportRequest {
  project: Project
  folderName: string
}

export interface ExportSuccess {
  ok: true
  path: string
  fileCount: number
  recipeCount: number
  preservedCount: number
  warnings: string[]
}

export type ExportResult = ExportSuccess | Failure

export type ImportResult = ({ ok: true; project: Project; sourcePath: string }) | Failure

export interface SaveProjectRequest {
  project: Project
  /** Existing project path; omitted for a first save / save-as. */
  filePath?: string | null
  suggestedName: string
}

export type SaveProjectResult = ({ ok: true; path: string; savedAt: string }) | Failure

export type OpenProjectResult = ({ ok: true; project: Project; path: string }) | Failure

export interface AppInfo {
  version: string
  electron: string
  platform: string
}

export type AppInfoResult = ({ ok: true } & AppInfo) | Failure

export interface RevealResult {
  ok: boolean
}

export interface StudioApi {
  readonly platform: string
  importDataPack(kind: 'folder' | 'zip'): Promise<ImportResult>
  exportFolder(request: ExportRequest): Promise<ExportResult>
  exportZip(request: ExportRequest & { suggestedFileName: string }): Promise<ExportResult>
  saveProject(request: SaveProjectRequest): Promise<SaveProjectResult>
  openProject(): Promise<OpenProjectResult>
  revealPath(path: string): Promise<RevealResult>
  appInfo(): Promise<AppInfoResult>
  loadVanillaAssets(version: string): Promise<AssetLoadResult>
  chooseVanillaJar(version: string): Promise<AssetLoadResult>
  copyVanillaTexture(itemId: string): Promise<CopyTextureResult>
  exportModuleFolder(request: ModuleExportRequest): Promise<ModuleExportResult>
  exportModuleZip(request: ModuleExportRequest & { suggestedFileName: string }): Promise<ModuleExportResult>
  pickPng(): Promise<PickPngResult>
}
