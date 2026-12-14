import { ipcMain } from 'electron'
import type { Bus } from '../../shared/types'
import { busRepo } from '../repositories/busRepo'

export function registerBusIpc(): void {
  ipcMain.handle('bus:list', () => ({ data: busRepo.list() }))
  ipcMain.handle('bus:add', (_event, bus: Bus) => {
    busRepo.add({ ...bus, isActive: true })
    return { success: true }
  })
  ipcMain.handle('bus:import', (_event, list: Bus[]) => {
    if (!Array.isArray(list) || list.length === 0) throw new Error('Nothing to import')
    busRepo.replaceAll(list)
    return { success: true }
  })
  ipcMain.handle('bus:setActive', (_event, number: string, isActive: boolean) => ({
    success: busRepo.setActive(number, isActive),
  }))
  ipcMain.handle('bus:remove', (_event, number: string) => ({ success: busRepo.remove(number) }))
}
