import { and, eq } from 'drizzle-orm'
import type { AudioClipType, StopTimestamp } from '../../shared/types'
import { getDb } from '../db'
import { audioClips, routeStopTimestamps } from '../db/schema'

export type AudioClipRow = typeof audioClips.$inferSelect

export const audioRepo = {
  list(): AudioClipRow[] {
    return getDb().select().from(audioClips).all()
  },

  /**
   * Insert or replace the clip for one type and reference. A new route recording
   * makes the old stop marks point at the wrong words, so they go with it.
   */
  save(clip: { type: AudioClipType; refId: string; filePath: string; durationMs: number }): AudioClipRow {
    return getDb().transaction((tx) => {
      const values = { ...clip, updatedAt: Date.now() }
      tx.insert(audioClips)
        .values(values)
        .onConflictDoUpdate({ target: [audioClips.type, audioClips.refId], set: values })
        .run()
      if (clip.type === 'ROUTE') {
        tx.delete(routeStopTimestamps).where(eq(routeStopTimestamps.routeId, Number(clip.refId))).run()
      }
      return tx
        .select()
        .from(audioClips)
        .where(and(eq(audioClips.type, clip.type), eq(audioClips.refId, clip.refId)))
        .get()!
    })
  },

  stopTimestamps(routeId: number): StopTimestamp[] {
    return getDb()
      .select({
        stopId: routeStopTimestamps.stopId,
        startMs: routeStopTimestamps.startMs,
        endMs: routeStopTimestamps.endMs,
      })
      .from(routeStopTimestamps)
      .where(eq(routeStopTimestamps.routeId, routeId))
      .all()
  },

  replaceStopTimestamps(routeId: number, list: StopTimestamp[]): void {
    getDb().transaction((tx) => {
      tx.delete(routeStopTimestamps).where(eq(routeStopTimestamps.routeId, routeId)).run()
      for (const mark of list) tx.insert(routeStopTimestamps).values({ routeId, ...mark }).run()
    })
  },
}
