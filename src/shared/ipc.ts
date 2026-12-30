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
  assetsDownload: 'studio:assets-download',
  assetsCopyTexture: 'studio:assets-copy-texture',
  moduleExportFolder: 'studio:module-export-folder',
  moduleExportZip: 'studio:module-export-zip',
  pickPng: 'studio:pick-png',
  aiGetConfig: 'studio:ai-get-config',
  aiSaveConfig: 'studio:ai-save-config',
  aiClearKey: 'studio:ai-clear-key',
  aiChat: 'studio:ai-chat',
  aiTest: 'studio:ai-test',
  aiListModels: 'studio:ai-list-models'
} as const

export interface AiPublicConfig {
  baseUrl: string
  model: string
  hasKey: boolean
  encryptionAvailable: boolean
  keyStorage: 'dpapi' | 'memory' | 'none'
}

export type AiConfigResult = ({ ok: true; config: AiPublicConfig }) | Failure

export interface AiConfigSaveRequest {
  baseUrl: string
  model: string
  apiKey?: string
  clearKey?: boolean
}

export interface AiChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export interface AiChatRequest {
  messages: AiChatMessage[]
  context?: string
}

export interface AiChatSuccess {
  ok: true
  reply: string
  model?: string
  usage?: { promptTokens?: number; completionTokens?: number; totalTokens?: number }
}

export type AiChatResult = AiChatSuccess | Failure

export interface AiModelsRequest {
  baseUrl?: string
  apiKey?: string
}

export interface AiModelsSuccess {
  ok: true
  models: string[]
}

export type AiModelsResult = AiModelsSuccess | Failure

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

export type AssetSource = 'official' | 'mirror'

export interface AssetDownloadRequest {
  version: string
  source: AssetSource
}

export interface VanillaAssetInfo {
  available: boolean
  requestedVersion: string
  assetVersion?: string
  jarPath?: string
  itemTextures?: number
  blockTextures?: number
  source?: 'local' | AssetSource
  fallbackFrom?: AssetSource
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
  functionCount: number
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
  downloadVanillaClient(request: AssetDownloadRequest): Promise<AssetLoadResult>
  copyVanillaTexture(itemId: string): Promise<CopyTextureResult>
  exportModuleFolder(request: ModuleExportRequest): Promise<ModuleExportResult>
  exportModuleZip(request: ModuleExportRequest & { suggestedFileName: string }): Promise<ModuleExportResult>
  pickPng(): Promise<PickPngResult>
  aiGetConfig(): Promise<AiConfigResult>
  aiSaveConfig(request: AiConfigSaveRequest): Promise<AiConfigResult>
  aiClearKey(): Promise<AiConfigResult>
  aiChat(request: AiChatRequest): Promise<AiChatResult>
  aiTest(): Promise<AiChatResult>
  aiListModels(request: AiModelsRequest): Promise<AiModelsResult>
}
