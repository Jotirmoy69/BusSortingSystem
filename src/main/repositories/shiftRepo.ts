import { and, asc, eq } from 'drizzle-orm'
import type { Route, Shift, ShiftInput, StopConfig } from '../../shared/types'
import { getDb } from '../db'
import { routes, shifts, stopConfigs, stops } from '../db/schema'
import type { Tx } from './routeRepo'

export function writeStopConfig(tx: Tx | ReturnType<typeof getDb>, config: StopConfig): void {
  const { isActive, boys, girls } = config
  tx.insert(stopConfigs)
    .values(config)
    .onConflictDoUpdate({ target: [stopConfigs.stopId, stopConfigs.shiftId], set: { isActive, boys, girls } })
    .run()
}

export const shiftRepo = {
  list(): Shift[] {
    return getDb().select().from(shifts).orderBy(asc(shifts.sortOrder), asc(shifts.id)).all()
  },

  get(id: number): Shift | undefined {
    return getDb().select().from(shifts).where(eq(shifts.id, id)).get()
  },

  create(shift: ShiftInput): number {
    return getDb().insert(shifts).values(shift).returning({ id: shifts.id }).get().id
  },

  update(id: number, shift: ShiftInput): boolean {
    return getDb().update(shifts).set(shift).where(eq(shifts.id, id)).run().changes > 0
  },

  remove(id: number): boolean {
    return getDb().delete(shifts).where(eq(shifts.id, id)).run().changes > 0
  },

  clear(): void {
    getDb().delete(shifts).run()
  },

  stopConfigs(shiftId: number): StopConfig[] {
    return getDb()
      .select({
        stopId: stopConfigs.stopId,
        shiftId: stopConfigs.shiftId,
        isActive: stopConfigs.isActive,
        boys: stopConfigs.boys,
        girls: stopConfigs.girls,
      })
      .from(stopConfigs)
      .where(eq(stopConfigs.shiftId, shiftId))
      .all()
  },

  upsertStopConfig(config: StopConfig): void {
    writeStopConfig(getDb(), config)
  },

  /** Active routes, stops and counts of one shift. Totals are summed from the stands. */
  routes(shift: Shift): Route[] {
    const rows = getDb()
      .select({
        routeId: routes.id,
        route: routes.name,
        name: stops.name,
        boys: stopConfigs.boys,
        girls: stopConfigs.girls,
      })
      .from(stopConfigs)
      .innerJoin(stops, eq(stops.id, stopConfigs.stopId))
      .innerJoin(routes, eq(routes.id, stops.routeId))
      .where(and(
        eq(stopConfigs.shiftId, shift.id),
        eq(stopConfigs.isActive, true),
        eq(stops.isActive, true),
        eq(routes.isActive, true),
      ))
      .orderBy(asc(routes.id), asc(stops.position), asc(stops.id))
      .all()

    const byId = new Map<number, Route>()
    for (const row of rows) {
      let route = byId.get(row.routeId)
      if (!route) {
        route = { name: row.route, stands: [], totalBoys: 0, ...(shift.countsByGender && { totalGirls: 0 }) }
        byId.set(row.routeId, route)
      }
      const boys = shift.countsByGender ? row.boys : row.boys + row.girls
      route.stands.push({ name: row.name, boys, ...(shift.countsByGender && { girls: row.girls }) })
      route.totalBoys += boys
      if (route.totalGirls !== undefined) route.totalGirls += row.girls
    }
    return [...byId.values()]
  },
}
