import { asc, eq, max } from 'drizzle-orm'
import type { RouteInput, RouteRecord, StopInput, StopRecord } from '../../shared/types'
import { getDb } from '../db'
import { routes, stops } from '../db/schema'

export type Tx = Parameters<Parameters<ReturnType<typeof getDb>['transaction']>[0]>[0]

/** Appends a stop to the end of a route. */
export function insertStop(tx: Tx, routeId: number, stop: StopInput): number {
  const last = tx.select({ position: max(stops.position) }).from(stops).where(eq(stops.routeId, routeId)).get()
  const position = (last?.position ?? -1) + 1
  return tx.insert(stops).values({ ...stop, routeId, position }).returning({ id: stops.id }).get().id
}

export const routeRepo = {
  list(): RouteRecord[] {
    const stopsByRoute = new Map<number, StopRecord[]>()
    for (const stop of getDb().select().from(stops).orderBy(asc(stops.position), asc(stops.id)).all()) {
      const list = stopsByRoute.get(stop.routeId) ?? []
      list.push(stop)
      stopsByRoute.set(stop.routeId, list)
    }
    return getDb()
      .select()
      .from(routes)
      .orderBy(asc(routes.id))
      .all()
      .map((route) => ({ ...route, stops: stopsByRoute.get(route.id) ?? [] }))
  },

  get(id: number): RouteRecord | undefined {
    return this.list().find((route) => route.id === id)
  },

  create(route: RouteInput): number {
    return getDb().insert(routes).values(route).returning({ id: routes.id }).get().id
  },

  update(id: number, route: RouteInput): boolean {
    return getDb().update(routes).set(route).where(eq(routes.id, id)).run().changes > 0
  },

  remove(id: number): boolean {
    return getDb().delete(routes).where(eq(routes.id, id)).run().changes > 0
  },

  clear(): void {
    getDb().delete(routes).run()
  },

  createStop(routeId: number, stop: StopInput): number {
    return getDb().transaction((tx) => insertStop(tx, routeId, stop))
  },

  stopById(id: number): StopRecord | undefined {
    return getDb().select().from(stops).where(eq(stops.id, id)).get()
  },

  updateStop(id: number, stop: StopInput): boolean {
    return getDb().update(stops).set(stop).where(eq(stops.id, id)).run().changes > 0
  },

  reorderStops(stopIds: number[]): void {
    getDb().transaction((tx) => {
      stopIds.forEach((id, position) => tx.update(stops).set({ position }).where(eq(stops.id, id)).run())
    })
  },

  removeStop(id: number): boolean {
    return getDb().delete(stops).where(eq(stops.id, id)).run().changes > 0
  },
}
