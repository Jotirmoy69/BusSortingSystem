import { eq } from 'drizzle-orm'
import { ROUTE_COLORS, type CountRow, type GeographyRow, type Route } from '../../shared/types'
import { getDb } from '../db'
import { routes, stopConfigs, stops } from '../db/schema'
import { insertStop, type Tx } from './routeRepo'
import { writeStopConfig } from './shiftRepo'

// Names are matched without regard to case, but always stored as written:
// stand names are matched to recorded voice clips.
const key = (name: string) => name.trim().toLowerCase()

/** Returns a finder that reuses existing routes and stops and creates missing ones. */
function geographyFinder(tx: Tx) {
  const routeIds = new Map(tx.select().from(routes).all().map((route) => [key(route.name), route.id]))
  const stopIds = new Map(tx.select().from(stops).all().map((stop) => [`${stop.routeId}\n${key(stop.name)}`, stop.id]))
  const created = { routesCreated: 0, stopsCreated: 0, stopsSkipped: 0 }

  const find = (stop: string, route: string): number => {
    let routeId = routeIds.get(key(route))
    if (routeId === undefined) {
      const color = ROUTE_COLORS[routeIds.size % ROUTE_COLORS.length]
      routeId = tx.insert(routes).values({ name: route, color }).returning({ id: routes.id }).get().id
      routeIds.set(key(route), routeId)
      created.routesCreated++
    }
    const stopKey = `${routeId}\n${key(stop)}`
    let stopId = stopIds.get(stopKey)
    if (stopId === undefined) {
      stopId = insertStop(tx, routeId, { name: stop, nameBn: null, isActive: true })
      stopIds.set(stopKey, stopId)
      created.stopsCreated++
    } else {
      created.stopsSkipped++
    }
    return stopId
  }

  return { find, created }
}

export const importRepo = {
  geography(rows: GeographyRow[]) {
    return getDb().transaction((tx) => {
      const { find, created } = geographyFinder(tx)
      for (const row of rows) find(row.stop, row.route)
      return created
    })
  },

  /** Replaces one shift's counts. Other shifts and the geography are left alone. */
  shiftRoutes(shiftId: number, list: Route[]): number {
    return getDb().transaction((tx) => {
      const { find } = geographyFinder(tx)
      tx.delete(stopConfigs).where(eq(stopConfigs.shiftId, shiftId)).run()
      const seen = new Set<number>()
      for (const route of list) {
        for (const stand of route.stands) {
          const stopId = find(stand.name, route.name)
          if (seen.has(stopId)) throw new Error(`"${stand.name}" is listed twice on route "${route.name}"`)
          seen.add(stopId)
          writeStopConfig(tx, { stopId, shiftId, isActive: true, boys: stand.boys, girls: stand.girls ?? 0 })
        }
      }
      return seen.size
    })
  },

  /** Sets counts for existing stops. A name shared by several routes is never guessed. */
  counts(shiftId: number, rows: CountRow[]) {
    return getDb().transaction((tx) => {
      const byName = new Map<string, number[]>()
      for (const stop of tx.select().from(stops).all()) {
        byName.set(key(stop.name), [...(byName.get(key(stop.name)) ?? []), stop.id])
      }
      const notFound: string[] = []
      const ambiguous: string[] = []
      const seen = new Set<string>()
      let updated = 0
      for (const { stop, boys, girls } of rows) {
        if (seen.has(key(stop))) throw new Error(`"${stop}" is listed twice`)
        seen.add(key(stop))
        const ids = byName.get(key(stop)) ?? []
        if (ids.length === 0) notFound.push(stop)
        else if (ids.length > 1) ambiguous.push(stop)
        else {
          writeStopConfig(tx, { stopId: ids[0], shiftId, isActive: true, boys, girls })
          updated++
        }
      }
      return { updated, notFound, ambiguous }
    })
  },
}
