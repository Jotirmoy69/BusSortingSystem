import { and, asc, eq } from 'drizzle-orm'
import type { Route, Shift, Stand } from '../../shared/types'
import { getDb } from '../db'
import { routes, stands } from '../db/schema'

type Tx = Parameters<Parameters<ReturnType<typeof getDb>['transaction']>[0]>[0]

const matching = (shift: Shift, name: string) => and(eq(routes.shift, shift), eq(routes.name, name))

function insertStands(tx: Tx, routeId: number, list: Stand[]): void {
  list.forEach((stand, position) => {
    tx.insert(stands)
      .values({ routeId, position, name: stand.name, boys: stand.boys, girls: stand.girls ?? null })
      .run()
  })
}

function insertRoute(tx: Tx, shift: Shift, route: Route): void {
  const { id } = tx.insert(routes).values({ shift, name: route.name }).returning({ id: routes.id }).get()
  insertStands(tx, id, route.stands)
}

export const routeRepo = {
  /** Totals are summed from the stands, so they can never disagree with them. */
  list(shift: Shift): Route[] {
    const rows = getDb()
      .select()
      .from(routes)
      .leftJoin(stands, eq(stands.routeId, routes.id))
      .where(eq(routes.shift, shift))
      .orderBy(asc(routes.id), asc(stands.position))
      .all()

    const byId = new Map<number, Route>()
    for (const row of rows) {
      let route = byId.get(row.routes.id)
      if (!route) {
        route = { name: row.routes.name, stands: [], totalBoys: 0, ...(shift !== 'morning' && { totalGirls: 0 }) }
        byId.set(row.routes.id, route)
      }
      if (!row.stands) continue

      const { name, boys, girls } = row.stands
      route.stands.push({ name, boys, ...(girls !== null && { girls }) })
      route.totalBoys += boys
      if (route.totalGirls !== undefined) route.totalGirls += girls ?? 0
    }
    return [...byId.values()]
  },

  add(shift: Shift, route: Route): void {
    getDb().transaction((tx) => insertRoute(tx, shift, route))
  },

  replaceAll(shift: Shift, list: Route[]): void {
    getDb().transaction((tx) => {
      tx.delete(routes).where(eq(routes.shift, shift)).run()
      for (const route of list) insertRoute(tx, shift, route)
    })
  },

  update(shift: Shift, name: string, list: Stand[]): boolean {
    return getDb().transaction((tx) => {
      const route = tx.select({ id: routes.id }).from(routes).where(matching(shift, name)).get()
      if (!route) return false
      tx.delete(stands).where(eq(stands.routeId, route.id)).run()
      insertStands(tx, route.id, list)
      return true
    })
  },

  remove(shift: Shift, name: string): boolean {
    return getDb().delete(routes).where(matching(shift, name)).run().changes > 0
  },

  clear(): void {
    getDb().delete(routes).run()
  },
}
