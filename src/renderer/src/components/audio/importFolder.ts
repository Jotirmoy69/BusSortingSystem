// Loads a folder of recordings described by its manifest.json (see assets/audio).
// Trimming is already part of each file; the manifest adds where each stop is spoken.
import { z } from 'zod'
import type { AudioClipType, RouteRecord } from '../../../../shared/types'

const mark = z.object({ name: z.string(), startMs: z.number(), endMs: z.number() })
const manifestSchema = z.array(z.object({
  type: z.enum(['GREETING', 'ROUTE', 'BUS', 'GENDER']),
  refId: z.string().nullish(),
  route: z.string().optional(),
  file: z.string(),
  durationMs: z.number(),
  stops: z.array(mark).optional(),
}))
type Entry = z.infer<typeof manifestSchema>[number]

const key = (name: string) => name.trim().toLowerCase()

/** By name, else the route that holds the most of the recorded stops. */
function findRoute(routes: RouteRecord[], entry: Entry): RouteRecord | undefined {
  const named = routes.find((route) => key(route.name) === key(entry.route ?? ''))
  if (named) return named
  const shared = (route: RouteRecord) =>
    route.stops.filter((stop) => entry.stops?.some((m) => key(m.name) === key(stop.name))).length
  return routes.filter(shared).sort((a, b) => shared(b) - shared(a))[0]
}

async function save(type: AudioClipType, refId: string | null, file: File, durationMs: number) {
  const result = await window.api.audio.saveClip({ type, refId, buffer: await file.arrayBuffer(), durationMs })
  if (!result.success) throw new Error(`${file.name}: ${result.error}`)
}

export async function importAudioFolder(files: File[]): Promise<{ loaded: number; total: number; problems: string[] }> {
  // Paths start with the chosen folder's own name, which the manifest leaves out.
  const byPath = new Map(files.map((file) => [file.webkitRelativePath.split('/').slice(1).join('/'), file]))
  const manifestFile = byPath.get('manifest.json')
  if (!manifestFile) throw new Error('That folder has no manifest.json')
  const manifest = manifestSchema.parse(JSON.parse(await manifestFile.text()))
  const routes = (await window.api.route.list()).data ?? []

  let loaded = 0
  const problems: string[] = []
  for (const entry of manifest) {
    const file = byPath.get(entry.file)
    if (!file) {
      problems.push(`${entry.file} is missing`)
      continue
    }
    if (entry.type !== 'ROUTE') {
      await save(entry.type, entry.refId ?? null, file, entry.durationMs)
      loaded++
      continue
    }
    const route = findRoute(routes, entry)
    if (!route) {
      problems.push(`No route named ${entry.route}. Import routes first.`)
      continue
    }
    await save('ROUTE', String(route.id), file, entry.durationMs)
    loaded++

    const marks = []
    for (const { name, startMs, endMs } of entry.stops ?? []) {
      const stop = route.stops.find((s) => key(s.name) === key(name))
      if (stop) marks.push({ stopId: stop.id, startMs, endMs })
      else problems.push(`${route.name}: no stop named ${name}`)
    }
    const marked = new Set(marks.map((m) => m.stopId))
    const extra = route.stops.filter((stop) => !marked.has(stop.id))
    for (const stop of extra) problems.push(`${route.name}: ${stop.name} is not in the recording`)

    // Stops in spoken order let neighbouring ones play as one stretch.
    for (const result of [
      await window.api.stop.reorder(route.id, [...marked, ...extra.map((stop) => stop.id)]),
      await window.api.audio.saveStopTimestamps(route.id, marks),
    ]) {
      if (!result.success) throw new Error(`${route.name}: ${result.error}`)
    }
  }
  return { loaded, total: manifest.length, problems }
}
