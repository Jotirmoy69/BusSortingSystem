import { ipcMain } from 'electron'
import { createWindow } from '../services/windows'

interface DisplayData {
  buses: unknown[]
  shift: string | null
}

/** Open assignment windows, oldest first. The last focused one is what gets announced. */
const openWindows = new Map<number, DisplayData>()
let activeId: number | null = null

export function registerDisplayIpc(): void {
  ipcMain.handle('display:getCurrent', () => (activeId === null ? null : openWindows.get(activeId) ?? null))

  ipcMain.on('display:open', (_event, input: { buses?: unknown; shift?: string }) => {
    const data: DisplayData = {
      buses: Array.isArray(input?.buses) ? input.buses : [],
      shift: input?.shift || null,
    }
    const window = createWindow({
      title: data.shift ? `${data.shift} Shift Assignment Table` : 'Assignment Table',
      hash: '/new',
    })
    const id = window.id
    openWindows.set(id, data)
    const announceable = data.buses.length > 0
    if (announceable) activeId = id

    window.on('focus', () => {
      if (announceable) activeId = id
    })
    window.on('closed', () => {
      openWindows.delete(id)
      if (activeId === id) activeId = [...openWindows.keys()].pop() ?? null
    })
    window.webContents.once('did-finish-load', () => {
      setTimeout(() => {
        if (!window.isDestroyed()) window.webContents.send('display:data', data)
      }, 200)
    })
  })
}
