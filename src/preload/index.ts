import { contextBridge, ipcRenderer } from 'electron'
import { IPC, type StudioApi } from '../shared/ipc'

const api: StudioApi = {
  platform: process.platform,
  importDataPack: (kind) => ipcRenderer.invoke(IPC.importDataPack, kind),
  exportFolder: (request) => ipcRenderer.invoke(IPC.exportFolder, request),
  exportZip: (request) => ipcRenderer.invoke(IPC.exportZip, request),
  saveProject: (request) => ipcRenderer.invoke(IPC.saveProject, request),
  openProject: () => ipcRenderer.invoke(IPC.openProject),
  revealPath: (path) => ipcRenderer.invoke(IPC.revealPath, path),
  appInfo: () => ipcRenderer.invoke(IPC.appInfo),
  loadVanillaAssets: (version) => ipcRenderer.invoke(IPC.assetsLoad, version),
  chooseVanillaJar: (version) => ipcRenderer.invoke(IPC.assetsChoose, version),
  downloadVanillaClient: (request) => ipcRenderer.invoke(IPC.assetsDownload, request),
  copyVanillaTexture: (itemId) => ipcRenderer.invoke(IPC.assetsCopyTexture, itemId),
  exportModuleFolder: (request) => ipcRenderer.invoke(IPC.moduleExportFolder, request),
  exportModuleZip: (request) => ipcRenderer.invoke(IPC.moduleExportZip, request),
  pickPng: () => ipcRenderer.invoke(IPC.pickPng),
  aiGetConfig: () => ipcRenderer.invoke(IPC.aiGetConfig),
  aiSaveConfig: (request) => ipcRenderer.invoke(IPC.aiSaveConfig, request),
  aiClearKey: () => ipcRenderer.invoke(IPC.aiClearKey),
  aiChat: (request) => ipcRenderer.invoke(IPC.aiChat, request),
  aiTest: () => ipcRenderer.invoke(IPC.aiTest),
  aiListModels: (request) => ipcRenderer.invoke(IPC.aiListModels, request)
}

contextBridge.exposeInMainWorld('studio', api)
