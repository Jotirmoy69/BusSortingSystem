type Stand = { name?: string; stand?: string; originalName?: string; route?: string | null; gender?: string | null; order?: number }
export type SheetBus = { id?: string; number?: string | number; route?: string; gender?: string | null; trip?: number; stands?: Stand[] }
export type SheetRow = { key: string; route: string; stands: string[]; boys: string; girls: string; bus: string }

type Column = 'boys' | 'girls' | 'bus'
const COLUMNS: Column[] = ['boys', 'girls', 'bus']
type Stop = { route: string; name: string; order: number; buses: Record<Column, Set<string>> }

const compare = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true })
const label = (buses: Set<string>) => [...buses].sort(compare).join(', ')

/**
 * "Stands, boys' bus, girls' bus" rows from a bus-by-bus assignment. Every stand
 * is listed once; stands of a route that use the same buses share a row.
 */
export function buildRouteSheet(assignments: SheetBus[]): SheetRow[] {
  const stops = new Map<string, Stop>()

  for (const bus of assignments) {
    for (const stand of bus.stands ?? []) {
      const route = stand.route ?? bus.route ?? ''
      const name = stand.originalName ?? stand.name ?? stand.stand ?? ''
      const id = `${route}\n${name}`
      let stop = stops.get(id)
      if (!stop) {
        stop = { route, name, order: stand.order ?? stops.size, buses: { boys: new Set(), girls: new Set(), bus: new Set() } }
        stops.set(id, stop)
      }
      const gender = bus.gender ?? stand.gender
      stop.buses[gender === 'boys' || gender === 'girls' ? gender : 'bus'].add(`${bus.number ?? bus.id}${bus.trip === 2 ? ' (2nd)' : ''}`)
    }
  }

  const ordered = [...stops.values()].sort((a, b) => compare(a.route, b.route) || a.order - b.order)

  // Neighbouring stands share a row unless a column names different buses; a
  // stand with no boys (or no girls) does not break the row.
  const runs: { route: string; stands: string[]; buses: Record<Column, string> }[] = []
  for (const stop of ordered) {
    const buses = { boys: label(stop.buses.boys), girls: label(stop.buses.girls), bus: label(stop.buses.bus) }
    const last = runs[runs.length - 1]
    if (last?.route === stop.route && COLUMNS.every((c) => !last.buses[c] || !buses[c] || last.buses[c] === buses[c])) {
      last.stands.push(stop.name)
      for (const c of COLUMNS) last.buses[c] ||= buses[c]
    } else {
      runs.push({ route: stop.route, stands: [stop.name], buses })
    }
  }

  const rows = new Map<string, SheetRow>()
  for (const run of runs) {
    const key = [run.route, run.buses.boys, run.buses.girls, run.buses.bus].join('|')
    const row = rows.get(key)
    if (row) row.stands.push(...run.stands)
    else rows.set(key, { key, route: run.route, stands: [...run.stands], ...run.buses })
  }
  return [...rows.values()]
}
