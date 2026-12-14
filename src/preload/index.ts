import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type {
  AnnouncedBus, Announcements, AudioClip, SaveClipInput, StopTimestamp,
  Bus, CountImportResult, CountRow, CreateResult, GeographyImportResult, GeographyRow, ListResult, Result, Route,
  RouteInput, RouteRecord, Shift, ShiftInput, StopConfig, StopInput, UpdateCheck, UpdateEvent,
} from '../shared/types'

function subscribe(channel: string, listener: (...args: any[]) => void): () => void {
  const wrapped = (_event: IpcRendererEvent, ...args: any[]) => listener(...args)
  ipcRenderer.on(channel, wrapped)
  return () => {
    ipcRenderer.removeListener(channel, wrapped)
  }
}

const api = {
  bus: {
    list: (): Promise<ListResult<Bus>> => ipcRenderer.invoke('bus:list'),
    add: (bus: Bus): Promise<Result> => ipcRenderer.invoke('bus:add', bus),
    import: (list: Bus[]): Promise<Result> => ipcRenderer.invoke('bus:import', list),
    setActive: (number: string, isActive: boolean): Promise<Result> =>
      ipcRenderer.invoke('bus:setActive', number, isActive),
    remove: (number: string): Promise<Result> => ipcRenderer.invoke('bus:remove', number),
  },
  route: {
    list: (): Promise<ListResult<RouteRecord>> => ipcRenderer.invoke('route:list'),
    get: (id: number): Promise<Result & { data?: RouteRecord }> => ipcRenderer.invoke('route:get', id),
    create: (route: RouteInput): Promise<CreateResult> => ipcRenderer.invoke('route:create', route),
    update: (id: number, route: RouteInput): Promise<Result> => ipcRenderer.invoke('route:update', id, route),
    remove: (id: number): Promise<Result> => ipcRenderer.invoke('route:remove', id),
    clear: (): Promise<Result> => ipcRenderer.invoke('route:clear'),
    import: (rows: GeographyRow[]): Promise<GeographyImportResult> => ipcRenderer.invoke('route:import', rows),
  },
  stop: {
    create: (routeId: number, stop: StopInput): Promise<CreateResult> =>
      ipcRenderer.invoke('stop:create', routeId, stop),
    update: (id: number, stop: StopInput): Promise<Result> => ipcRenderer.invoke('stop:update', id, stop),
    reorder: (routeId: number, stopIds: number[]): Promise<Result> =>
      ipcRenderer.invoke('stop:reorder', routeId, stopIds),
    remove: (id: number): Promise<Result> => ipcRenderer.invoke('stop:remove', id),
  },
  shift: {
    list: (): Promise<ListResult<Shift>> => ipcRenderer.invoke('shift:list'),
    create: (shift: ShiftInput): Promise<CreateResult> => ipcRenderer.invoke('shift:create', shift),
    update: (id: number, shift: ShiftInput): Promise<Result> => ipcRenderer.invoke('shift:update', id, shift),
    remove: (id: number): Promise<Result> => ipcRenderer.invoke('shift:remove', id),
    routes: (id: number): Promise<ListResult<Route>> => ipcRenderer.invoke('shift:routes', id),
    stopConfigs: (id: number): Promise<ListResult<StopConfig>> => ipcRenderer.invoke('shift:stopConfigs', id),
    upsertStopConfig: (config: StopConfig): Promise<Result> =>
      ipcRenderer.invoke('shift:upsertStopConfig', config),
    importRoutes: (id: number, routes: Route[]): Promise<CountImportResult> =>
      ipcRenderer.invoke('shift:importRoutes', id, routes),
    importCounts: (id: number, rows: CountRow[]): Promise<CountImportResult> =>
      ipcRenderer.invoke('shift:importCounts', id, rows),
  },
  audio: {
    exportFolder: (): Promise<Result & { canceled?: boolean; path?: string; clips?: number }> =>
      ipcRenderer.invoke('audio:exportFolder'),
    list: (): Promise<ListResult<AudioClip>> => ipcRenderer.invoke('audio:list'),
    saveClip: (input: SaveClipInput): Promise<Result & { data?: AudioClip }> =>
      ipcRenderer.invoke('audio:saveClip', input),
    stopTimestamps: (routeId: number): Promise<ListResult<StopTimestamp>> =>
      ipcRenderer.invoke('audio:stopTimestamps', routeId),
    saveStopTimestamps: (routeId: number, timestamps: StopTimestamp[]): Promise<Result> =>
      ipcRenderer.invoke('audio:saveStopTimestamps', routeId, timestamps),
    announcements: (buses: AnnouncedBus[]): Promise<Result & { data?: Announcements }> =>
      ipcRenderer.invoke('audio:announcements', buses),
  },
  data: {
    reset: (): Promise<Result> => ipcRenderer.invoke('data:reset'),
    exportAll: (storage: Record<string, string>): Promise<Result & { canceled?: boolean; path?: string }> =>
      ipcRenderer.invoke('data:exportAll', storage),
    restoreAll: (): Promise<Result & { canceled?: boolean; storage?: Record<string, string> }> =>
      ipcRenderer.invoke('data:restoreAll'),
  },
  report: {
    exportPdf: (report: unknown): Promise<Result & { canceled?: boolean }> =>
      ipcRenderer.invoke('report:exportPdf', report),
  },
  display: {
    open: (data: { buses: unknown[]; shift: string }): void => ipcRenderer.send('display:open', data),
    getCurrent: () => ipcRenderer.invoke('display:getCurrent'),
    onData: (listener: (data: unknown) => void) => subscribe('display:data', listener),
  },
  update: {
    check: (): Promise<UpdateCheck> => ipcRenderer.invoke('update:check'),
    onEvent: (listener: (event: UpdateEvent, data: any) => void) => subscribe('update:event', listener),
  },
}

export type Api = typeof api

contextBridge.exposeInMainWorld('api', api)
