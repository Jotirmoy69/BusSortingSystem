import { app, BrowserWindow, dialog, globalShortcut } from 'electron'
import { closeDb, initDb } from './db'
import { registerIpc } from './ipc'
import { registerAudioScheme, serveAudioClips } from './services/audioProtocol'
import { setupAutoUpdates } from './services/updateService'
import { createWindow } from './services/windows'

let mainWindow: BrowserWindow | null = null

function openMainWindow(): void {
  mainWindow = createWindow()
}

// Only one copy may run. A second launch brings the first one forward.
if (!app.requestSingleInstanceLock()) {
  app.exit(0)
}

app.on('second-instance', () => {
  if (!mainWindow) return
  if (mainWindow.isDestroyed()) return openMainWindow()
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
})

registerAudioScheme()

app.whenReady().then(() => {
  try {
    initDb()
    serveAudioClips()
    registerIpc()
    globalShortcut.register('Control+Shift+I', () => {
      BrowserWindow.getFocusedWindow()?.webContents.toggleDevTools()
    })
    openMainWindow()
    setupAutoUpdates(() => mainWindow, closeDb)
  } catch (error) {
    console.error('Application startup failed:', error)
    dialog.showErrorBox('Startup Error', `Failed to start application: ${(error as Error).message}`)
    app.quit()
  }
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) openMainWindow()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('will-quit', closeDb)
