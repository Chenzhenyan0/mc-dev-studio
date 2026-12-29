import { app, BrowserWindow, dialog, ipcMain, shell, type IpcMainInvokeEvent } from 'electron'
import { extname } from 'node:path'
import { readFile } from 'node:fs/promises'
import { IPC, type AiChatRequest, type AiChatResult, type AiConfigResult, type AiConfigSaveRequest, type AiModelsRequest, type AiModelsResult, type AppInfoResult, type AssetDownloadRequest, type AssetLoadResult, type CopyTextureResult, type ExportRequest, type ExportResult, type ImportResult, type ModuleExportRequest, type ModuleExportResult, type OpenProjectResult, type PickPngResult, type RevealResult, type SaveProjectRequest, type SaveProjectResult } from '../shared/ipc'
import { slugifyFileStem } from '../shared/domain/paths'
import type { VanillaAssetService } from './vanillaAssets'
import type { AiConfigStore } from './aiConfigStore'
import { requestAiCompletion, requestAiModels, sanitizeAiMessages } from './aiClient'
import { pngDimensions } from './vanillaAssets'
import { writeVirtualFilesFolder, writeVirtualFilesZip } from './services'
import type { ResourcePackProject } from '../shared/modules/resourcepack'
import { buildResourcePackFiles } from '../shared/modules/resourcepack'
import { buildResourcePackMetaRecord } from '../shared/minecraft/packmeta'
import { validatePackMetaAgainstSchema } from '../shared/minecraft/schemas'
import type { PluginProjectConfig } from '../shared/modules/pluginproject'
import { buildPluginProjectFiles } from '../shared/modules/pluginproject'
import type { ModProjectConfig } from '../shared/modules/modproject'
import { buildModProjectFiles } from '../shared/modules/modproject'
import type { VirtualFile } from '../shared/modules/virtual'
import {
  importPackFromPath,
  loadProjectFromFile,
  saveProjectToFile,
  writeFolderExport,
  writeZipExport
} from './services'

function messageOf(error: unknown): string {
  return error instanceof Error && error.message ? error.message : '发生未知错误，请重试。'
}

function windowOf(event: IpcMainInvokeEvent): BrowserWindow | undefined {
  return BrowserWindow.fromWebContents(event.sender) ?? undefined
}

function buildModuleFiles(kind: unknown, payload: unknown): VirtualFile[] {
  if (kind === 'resourcepack') {
    const project = payload as ResourcePackProject
    const files = buildResourcePackFiles(project)
    const metaCheck = validatePackMetaAgainstSchema(buildResourcePackMetaRecord(project.version, project.description), project.version)
    if (!metaCheck.valid) throw new Error(`资源包 pack.mcmeta 未通过 Schema 校验：${metaCheck.errors.join('；')}`)
    return files
  }
  if (kind === 'plugin') return buildPluginProjectFiles(payload as PluginProjectConfig)
  if (kind === 'mod') return buildModProjectFiles(payload as ModProjectConfig)
  throw new Error('未知的工程类型。')
}

let registered = false

export function registerIpc(vanillaAssets: VanillaAssetService, aiConfig: AiConfigStore): void {
  if (registered) return
  registered = true

  ipcMain.handle(IPC.aiGetConfig, async (): Promise<AiConfigResult> => {
    try {
      return { ok: true, config: aiConfig.publicConfig() }
    } catch (error) {
      return { ok: false, error: messageOf(error) }
    }
  })

  ipcMain.handle(IPC.aiSaveConfig, async (_event, raw: AiConfigSaveRequest): Promise<AiConfigResult> => {
    try {
      const config = await aiConfig.save({
        baseUrl: String(raw?.baseUrl ?? ''),
        model: String(raw?.model ?? ''),
        apiKey: typeof raw?.apiKey === 'string' ? raw.apiKey : undefined,
        clearKey: raw?.clearKey === true
      })
      return { ok: true, config }
    } catch (error) {
      return { ok: false, error: messageOf(error) }
    }
  })

  ipcMain.handle(IPC.aiClearKey, async (): Promise<AiConfigResult> => {
    try {
      return { ok: true, config: await aiConfig.clearKey() }
    } catch (error) {
      return { ok: false, error: messageOf(error) }
    }
  })

  ipcMain.handle(IPC.aiChat, async (_event, raw: AiChatRequest): Promise<AiChatResult> => {
    try {
      const config = aiConfig.requestConfig()
      if (!config) return { ok: false, error: '尚未配置 AI 服务，请先在 AI 助手中填写 Base URL、模型和 API Key。' }
      const messages = sanitizeAiMessages(Array.isArray(raw?.messages) ? raw.messages : [])
      const context = typeof raw?.context === 'string' ? raw.context.slice(0, 30000) : ''
      const system = `你是 MC Dev Studio 的中文 AI 开发助手，专精 Minecraft Java 版数据包、资源包、Paper/Spigot 服务端插件，以及 Fabric/Forge/NeoForge/Quilt 模组工程。
请用简体中文回答，给出可以实际执行的步骤或 JSON/Gradle/Java 片段。不要声称你已经修改了用户的文件或执行过游戏/服务器。遇到不确定的版本 API、格式或未验证行为时必须明确说明，并建议核对对应版本的官方文档或原版文件。
${context ? `\n以下是用户当前工作区的只读上下文，可能不完整；只把它当参考，不要盲信：\n${context}` : ''}`
      const result = await requestAiCompletion(config, [{ role: 'system', content: system }, ...messages])
      return { ok: true, reply: result.reply, model: result.model, usage: result.usage }
    } catch (error) {
      return { ok: false, error: messageOf(error) }
    }
  })

  ipcMain.handle(IPC.aiListModels, async (_event, raw: AiModelsRequest): Promise<AiModelsResult> => {
    try {
      const saved = aiConfig.requestConfig()
      const baseUrl = typeof raw?.baseUrl === 'string' && raw.baseUrl.trim() ? raw.baseUrl : saved?.baseUrl ?? ''
      const apiKey = typeof raw?.apiKey === 'string' && raw.apiKey.trim() ? raw.apiKey : saved?.apiKey ?? ''
      if (!baseUrl) return { ok: false, error: '请先填写 Base URL。' }
      if (!apiKey) return { ok: false, error: '请先填写 API Key。' }
      const models = await requestAiModels({ baseUrl, apiKey })
      return { ok: true, models }
    } catch (error) {
      return { ok: false, error: messageOf(error) }
    }
  })

  ipcMain.handle(IPC.aiTest, async (): Promise<AiChatResult> => {
    try {
      const config = aiConfig.requestConfig()
      if (!config) return { ok: false, error: '尚未配置 AI 服务，请先保存 Base URL、模型和 API Key。' }
      const result = await requestAiCompletion(config, [
        { role: 'system', content: '你是连接测试助手。只回复“OK”。' },
        { role: 'user', content: '请只回复 OK。' }
      ], fetch, 30000)
      return { ok: true, reply: result.reply, model: result.model, usage: result.usage }
    } catch (error) {
      return { ok: false, error: messageOf(error) }
    }
  })

  ipcMain.handle(IPC.pickPng, async (event): Promise<PickPngResult> => {
    try {
      const win = windowOf(event)
      const picked = await dialog.showOpenDialog(win!, {
        title: '选择 PNG 物品贴图',
        properties: ['openFile'],
        filters: [{ name: 'PNG 图片', extensions: ['png'] }]
      })
      const chosen = picked.filePaths[0]
      if (picked.canceled || !chosen) return { ok: false, canceled: true }
      const buffer = await readFile(chosen)
      if (buffer.length > 8 * 1024 * 1024) return { ok: false, error: 'PNG 文件不能超过 8 MB。' }
      const dimensions = pngDimensions(buffer)
      if (!dimensions) return { ok: false, error: '所选文件不是合法的 PNG 图片。' }
      return {
        ok: true,
        base64: buffer.toString('base64'),
        width: dimensions.width,
        height: dimensions.height,
        fileName: chosen.split(/[\\/]/).pop() ?? 'texture.png'
      }
    } catch (error) {
      return { ok: false, error: messageOf(error) }
    }
  })

  ipcMain.handle(IPC.moduleExportFolder, async (event, raw: ModuleExportRequest): Promise<ModuleExportResult> => {
    try {
      const win = windowOf(event)
      const picked = await dialog.showOpenDialog(win!, { title: '选择工程导出的父文件夹', properties: ['openDirectory', 'createDirectory'] })
      const parent = picked.filePaths[0]
      if (picked.canceled || !parent) return { ok: false, canceled: true }
      const files = buildModuleFiles(raw.kind, raw.payload)
      return await writeVirtualFilesFolder(parent, raw.folderName, files)
    } catch (error) {
      return { ok: false, error: messageOf(error) }
    }
  })

  ipcMain.handle(IPC.moduleExportZip, async (event, raw: ModuleExportRequest & { suggestedFileName: string }): Promise<ModuleExportResult> => {
    try {
      const win = windowOf(event)
      const stem = slugifyFileStem(raw.suggestedFileName, 'my-project').replace(/\.zip$/i, '')
      const picked = await dialog.showSaveDialog(win!, {
        title: '导出工程 ZIP',
        defaultPath: `${stem || 'my-project'}.zip`,
        filters: [{ name: 'ZIP 压缩包', extensions: ['zip'] }]
      })
      if (picked.canceled || !picked.filePath) return { ok: false, canceled: true }
      const target = extname(picked.filePath).toLowerCase() === '.zip' ? picked.filePath : `${picked.filePath}.zip`
      const files = buildModuleFiles(raw.kind, raw.payload)
      return await writeVirtualFilesZip(target, files)
    } catch (error) {
      return { ok: false, error: messageOf(error) }
    }
  })

  ipcMain.handle(IPC.assetsLoad, async (_event, version: unknown): Promise<AssetLoadResult> => {
    try {
      const info = await vanillaAssets.load(typeof version === 'string' ? version : '1.21.11')
      return { ok: true, ...info }
    } catch (error) {
      return { ok: false, error: messageOf(error) }
    }
  })

  ipcMain.handle(IPC.assetsChoose, async (event, version: unknown): Promise<AssetLoadResult> => {
    try {
      const win = windowOf(event)
      const picked = await dialog.showOpenDialog(win!, {
        title: '选择 Minecraft 官方客户端 jar',
        properties: ['openFile'],
        filters: [{ name: 'Minecraft 客户端', extensions: ['jar'] }]
      })
      const chosen = picked.filePaths[0]
      if (picked.canceled || !chosen) return { ok: false, canceled: true }
      const info = await vanillaAssets.chooseJar(chosen, typeof version === 'string' ? version : '1.21.11')
      return { ok: true, ...info }
    } catch (error) {
      return { ok: false, error: messageOf(error) }
    }
  })

  ipcMain.handle(IPC.assetsDownload, async (_event, raw: AssetDownloadRequest): Promise<AssetLoadResult> => {
    try {
      const version = typeof raw?.version === 'string' ? raw.version : ''
      const source = raw?.source === 'mirror' ? 'mirror' : 'official'
      const info = await vanillaAssets.downloadClientJar(version, source)
      return { ok: true, ...info }
    } catch (error) {
      return { ok: false, error: messageOf(error) }
    }
  })

  ipcMain.handle(IPC.assetsCopyTexture, async (_event, rawItemId: unknown): Promise<CopyTextureResult> => {
    try {
      if (typeof rawItemId !== 'string') return { ok: false, error: '缺少物品 ID。' }
      const found = vanillaAssets.textureForItem(rawItemId)
      if (!found) return { ok: false, error: '本机官方客户端中没有找到该物品的原始贴图。' }
      return {
        ok: true,
        base64: found.buffer.toString('base64'),
        texturePath: found.texturePath,
        width: found.width,
        height: found.height
      }
    } catch (error) {
      return { ok: false, error: messageOf(error) }
    }
  })

  ipcMain.handle(IPC.importDataPack, async (event, kind: unknown): Promise<ImportResult> => {
    try {
      const win = windowOf(event)
      const wantZip = kind === 'zip'
      const picked = wantZip
        ? await dialog.showOpenDialog(win!, { title: '导入数据包 ZIP', properties: ['openFile'], filters: [{ name: '数据包 ZIP', extensions: ['zip'] }] })
        : await dialog.showOpenDialog(win!, { title: '导入数据包文件夹', properties: ['openDirectory'] })
      const chosen = picked.filePaths[0]
      if (picked.canceled || !chosen) return { ok: false, canceled: true }
      const project = await importPackFromPath(chosen)
      return { ok: true, project, sourcePath: chosen }
    } catch (error) {
      return { ok: false, error: messageOf(error) }
    }
  })

  ipcMain.handle(IPC.exportFolder, async (event, raw: ExportRequest): Promise<ExportResult> => {
    try {
      const win = windowOf(event)
      const picked = await dialog.showOpenDialog(win!, { title: '选择数据包导出的父文件夹', properties: ['openDirectory', 'createDirectory'] })
      const parent = picked.filePaths[0]
      if (picked.canceled || !parent) return { ok: false, canceled: true }
      return await writeFolderExport(parent, raw.folderName, raw.project)
    } catch (error) {
      return { ok: false, error: messageOf(error) }
    }
  })

  ipcMain.handle(IPC.exportZip, async (event, raw: ExportRequest & { suggestedFileName: string }): Promise<ExportResult> => {
    try {
      const win = windowOf(event)
      const stem = slugifyFileStem(raw.suggestedFileName).replace(/\.zip$/i, '')
      const picked = await dialog.showSaveDialog(win!, {
        title: '导出数据包 ZIP',
        defaultPath: `${stem || 'my-datapack'}.zip`,
        filters: [{ name: 'ZIP 压缩包', extensions: ['zip'] }]
      })
      if (picked.canceled || !picked.filePath) return { ok: false, canceled: true }
      const target = extname(picked.filePath).toLowerCase() === '.zip' ? picked.filePath : `${picked.filePath}.zip`
      return await writeZipExport(target, raw.project)
    } catch (error) {
      return { ok: false, error: messageOf(error) }
    }
  })

  ipcMain.handle(IPC.saveProject, async (event, raw: SaveProjectRequest): Promise<SaveProjectResult> => {
    try {
      let target = raw.filePath || null
      if (!target) {
        const win = windowOf(event)
        const stem = slugifyFileStem(raw.suggestedName, 'my-datapack').replace(/\.mcstudio$/i, '')
        const picked = await dialog.showSaveDialog(win!, {
          title: '保存 MC Dev Studio 项目',
          defaultPath: `${stem || 'my-datapack'}.mcstudio`,
          filters: [{ name: 'MC Dev Studio 项目', extensions: ['mcstudio'] }]
        })
        if (picked.canceled || !picked.filePath) return { ok: false, canceled: true }
        target = extname(picked.filePath).toLowerCase() === '.mcstudio' ? picked.filePath : `${picked.filePath}.mcstudio`
      }
      const saved = await saveProjectToFile(raw.project, target)
      return { ok: true, path: saved.path, savedAt: saved.savedAt }
    } catch (error) {
      return { ok: false, error: messageOf(error) }
    }
  })

  ipcMain.handle(IPC.openProject, async (event): Promise<OpenProjectResult> => {
    try {
      const win = windowOf(event)
      const picked = await dialog.showOpenDialog(win!, {
        title: '打开 MC Dev Studio 项目',
        properties: ['openFile'],
        filters: [{ name: 'MC Dev Studio 项目', extensions: ['mcstudio'] }]
      })
      const chosen = picked.filePaths[0]
      if (picked.canceled || !chosen) return { ok: false, canceled: true }
      const project = await loadProjectFromFile(chosen)
      return { ok: true, project, path: chosen }
    } catch (error) {
      return { ok: false, error: messageOf(error) }
    }
  })

  ipcMain.handle(IPC.revealPath, async (_event, rawPath: unknown): Promise<RevealResult> => {
    if (typeof rawPath !== 'string' || !rawPath) return { ok: false }
    try {
      shell.showItemInFolder(rawPath)
      return { ok: true }
    } catch {
      return { ok: false }
    }
  })

  ipcMain.handle(IPC.appInfo, (): AppInfoResult => {
    return { ok: true, version: app.getVersion(), electron: process.versions.electron ?? '', platform: process.platform }
  })
}
