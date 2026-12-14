import { BrowserWindow, dialog, type OpenDialogOptions, type SaveDialogOptions, type WebContents } from 'electron'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { z } from 'zod'
import { getDb } from '../db'
import { audioClips, buses, routes, routeStopTimestamps, shifts, stopConfigs, stops } from '../db/schema'
import { audioRepo } from '../repositories/audioRepo'
import { routeRepo } from '../repositories/routeRepo'
import { audioDirectory } from './audioProtocol'

/** Parents before children, so rows can be inserted in this order and deleted in reverse. */
const TABLES = { buses, routes, stops, shifts, stopConfigs, audioClips, routeStopTimestamps }
type TableName = keyof typeof TABLES
const TABLE_NAMES = Object.keys(TABLES) as TableName[]

const FORMAT = 'bus-management-backup'
const rows = z.array(z.record(z.string(), z.unknown()))
const backupSchema = z.object({
  format: z.literal(FORMAT, { errorMap: () => ({ message: 'This is not a Bus Management backup file' }) }),
  version: z.literal(1, { errorMap: () => ({ message: 'This backup was made by a different version of the app' }) }),
  tables: z.object(Object.fromEntries(TABLE_NAMES.map((name) => [name, rows])) as Record<TableName, typeof rows>),
  // Only names the app itself writes, so a file cannot be placed outside the audio folder.
  audio: z.record(z.string().regex(/^(GREETING|ROUTE|BUS|GENDER)\/[A-Za-z0-9_-]+\.webm$/), z.string()),
  storage: z.record(z.string(), z.string()),
})

const today = () => new Date().toISOString().slice(0, 10)

async function saveDialog(sender: WebContents, options: SaveDialogOptions) {
  const owner = BrowserWindow.fromWebContents(sender)
  const choice = owner ? await dialog.showSaveDialog(owner, options) : await dialog.showSaveDialog(options)
  return choice.canceled ? null : choice.filePath
}

async function openDialog(sender: WebContents, options: OpenDialogOptions) {
  const owner = BrowserWindow.fromWebContents(sender)
  const choice = owner ? await dialog.showOpenDialog(owner, options) : await dialog.showOpenDialog(options)
  return choice.canceled ? null : choice.filePaths[0]
}

async function run<T extends object>(work: () => Promise<T>) {
  try {
    return { success: true as const, ...(await work()) }
  } catch (error) {
    const message = error instanceof z.ZodError ? error.issues[0].message : (error as Error).message
    return { success: false as const, error: message }
  }
}

/** A route or bus name made safe to use as a file name. */
const safeName = (name: string) => name.replace(/[\\/:*?"<>|]/g, '-').trim() || 'unnamed'

/** Writes the recordings and a manifest.json that "Upload audio folder" reads back. */
function writeAudioFolder(folder: string): { clips: number } {
  const allRoutes = routeRepo.list()
  const used = new Set<string>()
  const manifest: object[] = []
  for (const clip of audioRepo.list()) {
    const source = join(audioDirectory(), clip.filePath)
    const route = clip.type === 'ROUTE' ? allRoutes.find((r) => String(r.id) === clip.refId) : undefined
    // A deleted route leaves its recording behind; there is nothing to attach it to.
    if (!existsSync(source) || (clip.type === 'ROUTE' && !route)) continue

    const base =
      clip.type === 'GREETING' ? 'greeting'
        : clip.type === 'GENDER' ? clip.refId.toLowerCase()
          : clip.type === 'BUS' ? `buses/${safeName(clip.refId)}`
            : `routes/${safeName(route!.name)}`
    let file = `${base}.webm`
    for (let n = 2; used.has(file.toLowerCase()); n++) file = `${base} ${n}.webm`
    used.add(file.toLowerCase())

    mkdirSync(dirname(join(folder, file)), { recursive: true })
    writeFileSync(join(folder, file), readFileSync(source))

    const names = new Map(route?.stops.map((stop) => [stop.id, stop.name]))
    manifest.push({
      type: clip.type,
      ...(route ? { route: route.name } : { refId: clip.refId || null }),
      file,
      durationMs: clip.durationMs,
      ...(route && {
        stops: audioRepo
          .stopTimestamps(route.id)
          .sort((a, b) => a.startMs - b.startMs)
          .map((mark) => ({ name: names.get(mark.stopId), startMs: mark.startMs, endMs: mark.endMs })),
      }),
    })
  }
  if (!manifest.length) throw new Error('There are no recordings to export')
  writeFileSync(join(folder, 'manifest.json'), JSON.stringify(manifest, null, 2))
  return { clips: manifest.length }
}

export const backupService = {
  exportAudio: (sender: WebContents) =>
    run(async () => {
      const parent = await openDialog(sender, {
        title: 'Choose where to put the audio folder',
        properties: ['openDirectory', 'createDirectory'],
      })
      if (!parent) return { canceled: true }
      let folder = join(parent, `bus-audio-${today()}`)
      for (let n = 2; existsSync(folder); n++) folder = join(parent, `bus-audio-${today()}-${n}`)
      mkdirSync(folder)
      try {
        return { ...writeAudioFolder(folder), path: folder }
      } catch (error) {
        rmSync(folder, { recursive: true, force: true })
        throw error
      }
    }),

  /** One file holding the database, the recordings and what the window keeps in local storage. */
  exportAll: (sender: WebContents, storage: unknown) =>
    run(async () => {
      const kept = backupSchema.shape.storage.parse(storage)
      const path = await saveDialog(sender, {
        title: 'Export all data',
        defaultPath: `bus-backup-${today()}.busbackup`,
        filters: [{ name: 'Bus Management backup', extensions: ['busbackup'] }],
      })
      if (!path) return { canceled: true }
      const audio: Record<string, string> = {}
      for (const clip of audioRepo.list()) {
        const source = join(audioDirectory(), clip.filePath)
        if (existsSync(source)) audio[clip.filePath] = readFileSync(source).toString('base64')
      }
      const tables = Object.fromEntries(TABLE_NAMES.map((name) => [name, getDb().select().from(TABLES[name]).all()]))
      writeFileSync(path, JSON.stringify({ format: FORMAT, version: 1, tables, audio, storage: kept }))
      return { path }
    }),

  /** Replaces everything with the contents of a backup file. */
  restoreAll: (sender: WebContents) =>
    run(async () => {
      const path = await openDialog(sender, {
        title: 'Restore from backup',
        properties: ['openFile'],
        filters: [{ name: 'Bus Management backup', extensions: ['busbackup'] }],
      })
      if (!path) return { canceled: true }
      const backup = backupSchema.parse(JSON.parse(readFileSync(path, 'utf8')))

      // The new recordings are written beside the old ones, which stay until the database has changed.
      const staged = `${audioDirectory()}.restore`
      rmSync(staged, { recursive: true, force: true })
      mkdirSync(staged, { recursive: true })
      try {
        for (const [file, data] of Object.entries(backup.audio)) {
          mkdirSync(dirname(join(staged, file)), { recursive: true })
          writeFileSync(join(staged, file), Buffer.from(data, 'base64'))
        }
        getDb().transaction((tx) => {
          for (const name of [...TABLE_NAMES].reverse()) tx.delete(TABLES[name]).run()
          for (const name of TABLE_NAMES) {
            for (const row of backup.tables[name]) tx.insert(TABLES[name]).values(row as never).run()
          }
        })
      } catch (error) {
        rmSync(staged, { recursive: true, force: true })
        throw error
      }
      rmSync(audioDirectory(), { recursive: true, force: true })
      renameSync(staged, audioDirectory())
      return { storage: backup.storage }
    }),
}
