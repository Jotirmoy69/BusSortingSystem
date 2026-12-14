/**
 * Turns assigned buses into playable announcements. Pure: no database, no side effects.
 *
 * Buses serving the same stops of the same route (a boys bus and a girls bus, say)
 * share one announcement. A bus serving only part of a route gets its own, trimmed
 * to those stops of the route's recording.
 */
import type {
  AnnouncedBus, AnnouncementGroup, Announcements, RouteRecord, RunGender, StopTimestamp,
} from '../../shared/types'

export interface ClipLookup {
  greeting: string | null
  route: (routeId: number) => string | null
  bus: (busNumber: string) => string | null
  gender: (gender: RunGender) => string | null
}

const GENDER_ORDER: Record<RunGender, number> = { BOYS: 0, GIRLS: 1, MIXED: 2 }
const normalize = (value: unknown) => String(value ?? '').trim().toLowerCase()

export function busGender(bus: AnnouncedBus): RunGender {
  const genders = (bus.gender ? [bus.gender] : bus.stands.map((stand) => stand.gender)).map(normalize)
  if (genders.every((gender) => gender.startsWith('boy'))) return 'BOYS'
  if (genders.every((gender) => gender.startsWith('girl'))) return 'GIRLS'
  return 'MIXED'
}

interface Group {
  route: RouteRecord
  /** Indexes into the route's stops, in route order. */
  stops: number[]
  members: { busNumber: string; gender: RunGender }[]
}

export function buildAnnouncements(
  buses: AnnouncedBus[],
  routes: RouteRecord[],
  clips: ClipLookup,
  timestamps: (routeId: number) => StopTimestamp[],
): Announcements {
  const groups = new Map<string, Group>()
  const unmatched = new Set<string>()

  for (const bus of buses) {
    const served = new Map<RouteRecord, Set<number>>()
    for (const stand of bus.stands) {
      // A split stand is named "X (part 2)"; its stop is the original name.
      const name = normalize(stand.originalName || stand.name)
      // Assignments saved before stands carried a route match by name alone.
      const owners = routes.filter((route) =>
        (stand.route ? normalize(route.name) === normalize(stand.route) : true) &&
        route.stops.some((stop) => normalize(stop.name) === name))
      if (owners.length !== 1) {
        unmatched.add(stand.originalName || stand.name)
        continue
      }
      const stops = served.get(owners[0]) ?? new Set<number>()
      stops.add(owners[0].stops.findIndex((stop) => normalize(stop.name) === name))
      served.set(owners[0], stops)
    }

    for (const [route, indexes] of served) {
      const stops = [...indexes].sort((a, b) => a - b)
      const key = `${route.id}|${stops.join(',')}`
      const group = groups.get(key) ?? { route, stops, members: [] }
      group.members.push({ busNumber: bus.number, gender: busGender(bus) })
      groups.set(key, group)
    }
  }

  const result: AnnouncementGroup[] = [...groups].map(([key, { route, stops, members }]) => {
    const marks = new Map(timestamps(route.id).map((mark) => [mark.stopId, mark]))
    const allMarked = stops.every((index) => marks.has(route.stops[index].id))

    // Stops next to each other on the route play as one stretch. A skipped stop
    // splits the stretch, so its name is never read out for this bus.
    const routeSegments: { startMs: number; endMs: number }[] = []
    if (allMarked) {
      stops.forEach((index, i) => {
        const mark = marks.get(route.stops[index].id)!
        const last = routeSegments.at(-1)
        if (last && stops[i - 1] === index - 1 && mark.startMs >= last.startMs) {
          last.endMs = Math.max(last.endMs, mark.endMs)
        } else {
          routeSegments.push({ startMs: mark.startMs, endMs: mark.endMs })
        }
      })
    }

    const entries = [...members]
      .sort((a, b) => GENDER_ORDER[a.gender] - GENDER_ORDER[b.gender])
      .map((member) => ({
        ...member,
        busClipUrl: clips.bus(member.busNumber),
        genderClipUrl: clips.gender(member.gender),
      }))
    const routeClipUrl = clips.route(route.id)

    return {
      key,
      routeName: route.name,
      stopNames: stops.map((index) => route.stops[index].name),
      greetingClipUrl: clips.greeting,
      routeClipUrl,
      routeSegments,
      entries,
      isComplete: Boolean(clips.greeting && routeClipUrl && routeSegments.length) &&
        entries.every((entry) => entry.busClipUrl && entry.genderClipUrl),
    }
  })

  return { groups: result, unmatched: [...unmatched] }
}
