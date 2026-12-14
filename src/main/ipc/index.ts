import { ipcMain } from 'electron'
import { busRepo } from '../repositories/busRepo'
import { seedShifts } from '../db'
import { routeRepo } from '../repositories/routeRepo'
import { shiftRepo } from '../repositories/shiftRepo'
import { exportAssignmentPdf } from '../services/reportService'
import { registerBusIpc } from './bus.ipc'
import { registerDisplayIpc } from './display.ipc'
import { registerRouteIpc } from './route.ipc'

export function registerIpc(): void {
  registerBusIpc()
  registerRouteIpc()
  registerDisplayIpc()
  ipcMain.handle('report:exportPdf', (event, report) => exportAssignmentPdf(event.sender, report))
  ipcMain.handle('data:reset', () => {
    busRepo.clear()
    routeRepo.clear()
    shiftRepo.clear()
    seedShifts()
    return { success: true }
  })
}
