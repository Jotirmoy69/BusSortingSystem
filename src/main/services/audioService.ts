import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import type { AudioClip, AudioClipType } from '../../shared/types'
import { buildAnnouncements } from '../engine/announcementBuilder'
import { audioRepo, type AudioClipRow } from '../repositories/audioRepo'
import { routeRepo } from '../repositories/routeRepo'
import { audioDirectory } from './audioProtocol'
import { count, guard, id } from './validate'

const clipSchema = z.object({
  type: z.enum(['GREETING', 'ROUTE', 'BUS', 'GENDER']),
  refId: z.string().max(100).nullable(),
  buffer: z.instanceof(ArrayBuffer),
  durationMs: z.number().nonnegative(),
})
const marksSchema = z.array(z.object({ stopId: id, startMs: count.max(3_600_000), endMs: count.max(3_600_000) }))
const text = z.string().nullish()
const busesSchema = z.array(z.object({
  number: z.coerce.string(),
  gender: text,
  stands: z.array(z.object({ route: text, name: z.string(), originalName: z.string().optional(), gender: text })),
}))

/** Keeps any bus number usable as a file name. */
const fileName = (refId: string) =>
  `${refId.replace(/[^A-Za-z0-9-]/g, (char) => `_${char.codePointAt(0)!.toString(16)}`) || 'default'}.webm`

const toClip = (row: AudioClipRow): AudioClip => ({
  id: row.id,
  type: row.type,
  refId: row.refId || null,
  // A real host ("clip") keeps the first folder from being read as the host.
  url: `audio-file://clip/${row.filePath}?t=${row.updatedAt}`,
  durationMs: row.durationMs,
})

export const audioService = {
  list: () => guard(() => ({ data: audioRepo.list().map(toClip) })),

  saveClip: (input: unknown) =>
    guard(() => {
      const clip = clipSchema.parse(input)
      const refId = clip.refId ?? ''
      const name = fileName(refId)
      mkdirSync(join(audioDirectory(), clip.type), { recursive: true })
      writeFileSync(join(audioDirectory(), clip.type, name), Buffer.from(clip.buffer))
      const row = audioRepo.save({
        type: clip.type,
        refId,
        filePath: `${clip.type}/${name}`,
        durationMs: Math.round(clip.durationMs),
      })
      return { data: toClip(row) }
    }),

  stopTimestamps: (routeId: unknown) => guard(() => ({ data: audioRepo.stopTimestamps(id.parse(routeId)) })),

  saveStopTimestamps: (routeId: unknown, list: unknown) =>
    guard(() => {
      audioRepo.replaceStopTimestamps(id.parse(routeId), marksSchema.parse(list))
      return {}
    }),

  announcements: (buses: unknown) =>
    guard(() => {
      const clips = new Map(audioRepo.list().map((row) => [`${row.type}:${row.refId}`, toClip(row).url]))
      const url = (type: AudioClipType, refId: string | number) => clips.get(`${type}:${refId}`) ?? null
      return {
        data: buildAnnouncements(
          busesSchema.parse(buses),
          routeRepo.list(),
          {
            greeting: url('GREETING', ''),
            route: (routeId) => url('ROUTE', routeId),
            bus: (number) => url('BUS', number),
            gender: (value) => url('GENDER', value),
          },
          audioRepo.stopTimestamps,
        ),
      }
    }),
}
