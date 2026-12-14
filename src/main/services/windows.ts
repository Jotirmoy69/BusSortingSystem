import { BrowserWindow, app } from 'electron'
import { join } from 'node:path'

export const logoPath = (): string =>
  join(__dirname, app.isPackaged ? '../renderer/bcpsc.png' : '../../src/renderer/public/bcpsc.png')

export function createWindow(options: { title?: string; hash?: string } = {}): BrowserWindow {
  const window = new BrowserWindow({
    width: 1920,
    height: 1080,
    autoHideMenuBar: true,
    icon: logoPath(),
    show: false,
    ...(options.title && { title: options.title }),
    webPreferences: {
      preload: join(__dirname, '../preload/index.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  const devUrl = process.env.ELECTRON_RENDERER_URL
  if (!app.isPackaged && devUrl) {
    window.loadURL(options.hash ? `${devUrl}#${options.hash}` : devUrl)
  } else {
    window.loadFile(join(__dirname, '../renderer/index.html'), { hash: options.hash })
  }

  window.once('ready-to-show', () => window.show())
  return window
}
