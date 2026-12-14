import { ipcMain } from 'electron'
import { busRepo } from '../repositories/busRepo'
import { seedShifts } from '../db'
import { routeRepo } from '../repositories/routeRepo'
import { shiftRepo } from '../repositories/shiftRepo'
import { backupService } from '../services/backupService'
import { exportAssignmentPdf } from '../services/reportService'
import { registerAudioIpc } from './audio.ipc'
import { registerBusIpc } from './bus.ipc'
import { registerDisplayIpc } from './display.ipc'
import { registerRouteIpc } from './route.ipc'

export function registerIpc(): void {
  registerAudioIpc()
  registerBusIpc()
  registerRouteIpc()
  registerDisplayIpc()
  ipcMain.handle('report:exportPdf', (event, report) => exportAssignmentPdf(event.sender, report))
  ipcMain.handle('audio:exportFolder', (event) => backupService.exportAudio(event.sender))
  ipcMain.handle('data:exportAll', (event, storage) => backupService.exportAll(event.sender, storage))
  ipcMain.handle('data:restoreAll', (event) => backupService.restoreAll(event.sender))
  ipcMain.handle('data:reset', () => {
    busRepo.clear()
    routeRepo.clear()
    shiftRepo.clear()
    seedShifts()
    return { success: true }
  })
}
