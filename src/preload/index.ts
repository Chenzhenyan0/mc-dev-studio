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
  copyVanillaTexture: (itemId) => ipcRenderer.invoke(IPC.assetsCopyTexture, itemId),
  exportModuleFolder: (request) => ipcRenderer.invoke(IPC.moduleExportFolder, request),
  exportModuleZip: (request) => ipcRenderer.invoke(IPC.moduleExportZip, request),
  pickPng: () => ipcRenderer.invoke(IPC.pickPng)
}

contextBridge.exposeInMainWorld('studio', api)
