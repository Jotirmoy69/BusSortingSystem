import { app, dialog, ipcMain, type BrowserWindow } from 'electron'
import electronUpdater from 'electron-updater'
import type { UpdateCheck, UpdateEvent } from '../../shared/types'

const { autoUpdater } = electronUpdater

export function setupAutoUpdates(getWindow: () => BrowserWindow | null, beforeInstall: () => void): void {
  let pending: ReturnType<typeof autoUpdater.checkForUpdates> | undefined
  const check = () => {
    pending ??= autoUpdater.checkForUpdates().finally(() => {
      pending = undefined
    })
    return pending
  }

  ipcMain.handle('update:check', async (): Promise<UpdateCheck> => {
    const currentVersion = app.getVersion()
    if (!app.isPackaged) return { status: 'unavailable', currentVersion }
    try {
      const result = await check()
      return {
        status: result?.isUpdateAvailable ? 'available' : 'current',
        currentVersion,
        availableVersion: result?.updateInfo?.version,
      }
    } catch (error) {
      return { status: 'error', currentVersion, error: (error as Error).message }
    }
  })

  if (!app.isPackaged) return

  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true

  let downloading = false
  let lastPercent = -1
  const notify = (event: UpdateEvent, data: Record<string, unknown> = {}) => {
    const window = getWindow()
    if (window && !window.isDestroyed()) window.webContents.send('update:event', event, data)
  }

  autoUpdater.on('update-available', (info) => {
    downloading = true
    lastPercent = -1
    notify('download-started', { version: info.version })
  })
  autoUpdater.on('download-progress', (progress) => {
    const percent = Math.floor(progress.percent)
    if (percent === lastPercent) return
    lastPercent = percent
    notify('download-progress', { percent })
  })
  autoUpdater.on('error', (error) => {
    console.error('Auto-update error:', error)
    if (!downloading) return
    downloading = false
    notify('download-failed')
  })
  autoUpdater.on('update-downloaded', async (info) => {
    downloading = false
    notify('download-complete')
    const window = getWindow()
    if (!window || window.isDestroyed()) return

    const { response } = await dialog.showMessageBox(window, {
      type: 'info',
      title: 'Update ready',
      message: `Version ${info.version} is ready to install.`,
      detail: 'Restart the app now to finish installing the update, or choose Later to continue working.',
      buttons: ['Restart now', 'Later'],
      defaultId: 0,
      cancelId: 1,
      noLink: true,
    })
    if (response === 0) {
      beforeInstall()
      autoUpdater.quitAndInstall(false, true)
    }
  })

  const checkQuietly = () => {
    check().catch((error) => console.error('Unable to check for updates:', error))
  }
  setTimeout(checkQuietly, 12_000)
  setInterval(checkQuietly, 6 * 60 * 60 * 1000).unref()
}
