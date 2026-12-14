import { ipcMain } from 'electron'
import type { Route, Shift, Stand } from '../../shared/types'
import { routeRepo } from '../repositories/routeRepo'

export function registerRouteIpc(): void {
  ipcMain.handle('route:list', (_event, shift: Shift) => ({ data: routeRepo.list(shift) }))
  ipcMain.handle('route:add', (_event, shift: Shift, route: Route) => {
    routeRepo.add(shift, route)
    return { success: true }
  })
  // An import replaces the shift inside one transaction, so a bad file changes nothing.
  ipcMain.handle('route:import', (_event, shift: Shift, list: Route[]) => {
    if (!Array.isArray(list) || list.length === 0) throw new Error('Nothing to import')
    routeRepo.replaceAll(shift, list)
    return { success: true }
  })
  ipcMain.handle('route:update', (_event, shift: Shift, name: string, stands: Stand[]) => {
    if (!name || !Array.isArray(stands)) return { success: false, error: 'Invalid input data' }
    const found = routeRepo.update(shift, name, stands)
    return found ? { success: true } : { success: false, error: 'Route not found' }
  })
  ipcMain.handle('route:remove', (_event, shift: Shift, name: string) => ({
    success: routeRepo.remove(shift, name),
  }))
}
