import { asc, eq } from 'drizzle-orm'
import type { Bus } from '../../shared/types'
import { getDb } from '../db'
import { buses } from '../db/schema'

export const busRepo = {
  list(): Bus[] {
    return getDb()
      .select({ number: buses.number, capacity: buses.capacity, isActive: buses.isActive })
      .from(buses)
      .orderBy(asc(buses.id))
      .all()
  },

  add(bus: Bus): void {
    getDb().insert(buses).values(bus).run()
  },

  replaceAll(list: Bus[]): void {
    getDb().transaction((tx) => {
      tx.delete(buses).run()
      for (const bus of list) tx.insert(buses).values(bus).run()
    })
  },

  setActive(number: string, isActive: boolean): boolean {
    return getDb().update(buses).set({ isActive }).where(eq(buses.number, number)).run().changes > 0
  },

  remove(number: string): boolean {
    return getDb().delete(buses).where(eq(buses.number, number)).run().changes > 0
  },

  clear(): void {
    getDb().delete(buses).run()
  },
}
