import { contextBridge, ipcRenderer } from 'electron'
contextBridge.exposeInMainWorld('studio', {
  platform: process.platform,
  exportFolder: (req: unknown) => ipcRenderer.invoke('export:folder', req),
  importOpen: () => ipcRenderer.invoke('import:open'),
  saveAs: (req: unknown) => ipcRenderer.invoke('export:saveas', req)
})
