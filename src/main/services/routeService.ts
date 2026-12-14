import { z } from 'zod'
import { ROUTE_COLORS } from '../../shared/types'
import { importRepo } from '../repositories/importRepo'
import { routeRepo } from '../repositories/routeRepo'
import { count, found, guard, id, name, optionalText } from './validate'

const minutes = count.max(600, 'Travel time is at most 600 minutes')
const routeSchema = z.object({
  name,
  nameBn: optionalText(100),
  color: z.enum(ROUTE_COLORS),
  isActive: z.boolean(),
  notes: optionalText(500),
  inboundMinutes: minutes,
  outboundMinutes: minutes,
})
const stopSchema = z.object({ name, nameBn: optionalText(100), isActive: z.boolean() })
const geographyRows = z.array(z.object({ stop: name, route: name })).min(1, 'Nothing to import')

function assertFreeStopName(routeId: number, stopName: string, ownId?: number): void {
  const route = routeRepo.get(routeId)
  if (!route) throw new Error('Route not found')
  const taken = route.stops.some((s) => s.id !== ownId && s.name.trim().toLowerCase() === stopName.toLowerCase())
  if (taken) throw new Error(`Stop "${stopName}" is already on this route`)
}

export const routeService = {
  list: () => guard(() => ({ data: routeRepo.list() })),
  get: (routeId: unknown) =>
    guard(() => {
      const route = routeRepo.get(id.parse(routeId))
      if (!route) throw new Error('Route not found')
      return { data: route }
    }),
  create: (input: unknown) => guard(() => ({ id: routeRepo.create(routeSchema.parse(input)) })),
  update: (routeId: unknown, input: unknown) =>
    guard(() => found(routeRepo.update(id.parse(routeId), routeSchema.parse(input)), 'Route')),
  remove: (routeId: unknown) => guard(() => found(routeRepo.remove(id.parse(routeId)), 'Route')),
  clear: () =>
    guard(() => {
      routeRepo.clear()
      return {}
    }),
  importGeography: (rows: unknown) => guard(() => importRepo.geography(geographyRows.parse(rows))),

  createStop: (routeId: unknown, input: unknown) =>
    guard(() => {
      const owner = id.parse(routeId)
      const stop = stopSchema.parse(input)
      assertFreeStopName(owner, stop.name)
      return { id: routeRepo.createStop(owner, stop) }
    }),
  updateStop: (stopId: unknown, input: unknown) =>
    guard(() => {
      const own = id.parse(stopId)
      const stop = stopSchema.parse(input)
      const current = routeRepo.stopById(own)
      if (!current) throw new Error('Stop not found')
      if (current.name !== stop.name) assertFreeStopName(current.routeId, stop.name, own)
      return found(routeRepo.updateStop(own, stop), 'Stop')
    }),
  reorderStops: (routeId: unknown, stopIds: unknown) =>
    guard(() => {
      const ids = z.array(id).parse(stopIds)
      const own = new Set(routeRepo.get(id.parse(routeId))?.stops.map((stop) => stop.id))
      if (ids.length !== own.size || new Set(ids).size !== own.size || !ids.every((stopId) => own.has(stopId))) {
        throw new Error('The stop list changed. Reload and try again.')
      }
      routeRepo.reorderStops(ids)
      return {}
    }),
  removeStop: (stopId: unknown) => guard(() => found(routeRepo.removeStop(id.parse(stopId)), 'Stop')),
}
