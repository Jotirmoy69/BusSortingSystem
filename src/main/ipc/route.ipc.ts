import { ipcMain } from 'electron'
import { routeService } from '../services/routeService'
import { shiftService } from '../services/shiftService'

const handlers: Record<string, (first?: unknown, second?: unknown) => unknown> = {
  'route:list': routeService.list,
  'route:get': routeService.get,
  'route:create': routeService.create,
  'route:update': routeService.update,
  'route:remove': routeService.remove,
  'route:clear': routeService.clear,
  'route:import': routeService.importGeography,
  'stop:create': routeService.createStop,
  'stop:update': routeService.updateStop,
  'stop:reorder': routeService.reorderStops,
  'stop:remove': routeService.removeStop,
  'shift:list': shiftService.list,
  'shift:create': shiftService.create,
  'shift:update': shiftService.update,
  'shift:remove': shiftService.remove,
  'shift:routes': shiftService.routes,
  'shift:stopConfigs': shiftService.stopConfigs,
  'shift:upsertStopConfig': shiftService.upsertStopConfig,
  'shift:importRoutes': shiftService.importRoutes,
  'shift:importCounts': shiftService.importCounts,
}

export function registerRouteIpc(): void {
  for (const [channel, handler] of Object.entries(handlers)) {
    ipcMain.handle(channel, (_event, first, second) => handler(first, second))
  }
}
