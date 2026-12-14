import { ipcMain } from 'electron'
import { audioService } from '../services/audioService'

export function registerAudioIpc(): void {
  ipcMain.handle('audio:list', () => audioService.list())
  ipcMain.handle('audio:saveClip', (_event, input) => audioService.saveClip(input))
  ipcMain.handle('audio:stopTimestamps', (_event, routeId) => audioService.stopTimestamps(routeId))
  ipcMain.handle('audio:saveStopTimestamps', (_event, routeId, list) => audioService.saveStopTimestamps(routeId, list))
  ipcMain.handle('audio:announcements', (_event, buses) => audioService.announcements(buses))
}
