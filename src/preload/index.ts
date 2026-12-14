import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { Bus, ListResult, Result, Route, Shift, Stand, UpdateCheck, UpdateEvent } from '../shared/types'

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
    list: (shift: Shift): Promise<ListResult<Route>> => ipcRenderer.invoke('route:list', shift),
    add: (shift: Shift, route: Route): Promise<Result> => ipcRenderer.invoke('route:add', shift, route),
    import: (shift: Shift, list: Route[]): Promise<Result> => ipcRenderer.invoke('route:import', shift, list),
    update: (shift: Shift, name: string, stands: Stand[]): Promise<Result> =>
      ipcRenderer.invoke('route:update', shift, name, stands),
    remove: (shift: Shift, name: string): Promise<Result> => ipcRenderer.invoke('route:remove', shift, name),
  },
  data: {
    reset: (): Promise<Result> => ipcRenderer.invoke('data:reset'),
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
