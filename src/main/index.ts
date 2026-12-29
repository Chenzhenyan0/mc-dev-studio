import { app, BrowserWindow, session } from 'electron'
import { join } from 'node:path'
import { registerIpc } from './ipc'

export function createMainWindow(opts: {show?: boolean} = {}) {
  const window = new BrowserWindow({
    width: 1360, height: 890, minWidth: 1010, minHeight: 680,
    backgroundColor: '#101416', autoHideMenuBar: true, show: opts.show ?? false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      nodeIntegration: false, sandbox: true, contextIsolation: true
    }
  })
  window.removeMenu()
  window.webContents.setWindowOpenHandler(() => ({action: 'deny'}))
  window.webContents.on('will-navigate', e => e.preventDefault())
  window.once('ready-to-show', () => window.show())
  const url = !app.isPackaged && process.env.ELECTRON_RENDERER_URL
  if (url) void window.loadURL(url)
  else void window.loadFile(join(__dirname, '../renderer/index.html'))
  return window
}

app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, done) => done(false))
  registerIpc()
  createMainWindow()
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createMainWindow() })
})
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
