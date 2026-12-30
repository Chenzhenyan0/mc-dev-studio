import { app, BrowserWindow, Menu, protocol, safeStorage } from 'electron'
import { join } from 'node:path'
import { registerIpc } from './ipc'
import { registerVanillaTextureProtocol, VanillaAssetService } from './vanillaAssets'
import { AiConfigStore } from './aiConfigStore'

if (process.env.MC_STUDIO_USER_DATA) {
  app.setPath('userData', process.env.MC_STUDIO_USER_DATA)
}

protocol.registerSchemesAsPrivileged([
  { scheme: 'studio-texture', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }
])

let mainWindow: BrowserWindow | null = null

export function createMainWindow(options: { show?: boolean } = {}): BrowserWindow {
  const win = new BrowserWindow({
    width: 1480,
    height: 930,
    minWidth: 1160,
    minHeight: 700,
    show: false,
    backgroundColor: '#192238',
    title: 'MC Dev Studio · 一体化开发工坊',
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#192238',
      symbolColor: '#f3f5ff',
      height: 50
    },
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false
    }
  })
  mainWindow = win

  win.once('ready-to-show', () => {
    if (options.show !== false) win.show()
  })
  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null
  })

  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (event, url) => {
    const devUrl = process.env.ELECTRON_RENDERER_URL
    const allowed = devUrl ? url.startsWith(devUrl) : url.startsWith('file:')
    if (!allowed) event.preventDefault()
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    void win.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'))
  }
  return win
}

const hasLock = app.requestSingleInstanceLock()
if (!hasLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.show()
      mainWindow.focus()
    }
  })

  void app.whenReady().then(async () => {
    Menu.setApplicationMenu(null)
    const vanillaAssets = new VanillaAssetService(app.getPath('userData'))
    const aiConfig = new AiConfigStore(app.getPath('userData'), safeStorage)
    await aiConfig.init()
    registerVanillaTextureProtocol(vanillaAssets)
    registerIpc(vanillaAssets, aiConfig)
    createMainWindow()
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}
