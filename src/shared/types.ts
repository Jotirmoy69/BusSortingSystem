export interface Bus {
  number: string
  capacity: number
  isActive: boolean
}

export interface Stand {
  name: string
  boys: number
  /** Absent for shifts that record one student count per stop. */
  girls?: number
}

export interface Route {
  name: string
  stands: Stand[]
  totalBoys: number
  totalGirls?: number
}

export const ROUTE_COLORS = [
  'blue', 'green', 'orange', 'red', 'purple', 'pink', 'cyan', 'yellow', 'teal', 'gray',
] as const
export type RouteColor = (typeof ROUTE_COLORS)[number]

export interface RouteInput {
  name: string
  nameBn: string | null
  color: RouteColor
  isActive: boolean
  notes: string | null
  inboundMinutes: number
  outboundMinutes: number
}

export interface StopInput {
  name: string
  nameBn: string | null
  isActive: boolean
}

export interface StopRecord extends StopInput {
  id: number
  routeId: number
  position: number
}

export interface RouteRecord extends RouteInput {
  id: number
  stops: StopRecord[]
}

export const SHIFT_TIME_FIELDS = [
  'inboundDepartSchool',
  'inboundArriveStops',
  'inboundArriveSchool',
  'schoolStartTime',
  'schoolEndTime',
  'outboundDepartSchool',
  'outboundArriveStops',
] as const
export type ShiftTimeField = (typeof SHIFT_TIME_FIELDS)[number]

export const emptyShiftTimes = Object.fromEntries(SHIFT_TIME_FIELDS.map((field) => [field, null])) as Record<
  ShiftTimeField,
  string | null
>

export type GenderMode = 'COMBINED' | 'SEPARATED' | 'AUTO'

export interface ShiftInput extends Record<ShiftTimeField, string | null> {
  name: string
  nameBn: string | null
  sortOrder: number
  isActive: boolean
  /** Whether stops record boys and girls apart. */
  countsByGender: boolean
  /** Whether assignment puts boys and girls on separate buses. */
  genderMode: GenderMode
  defaultOverload: number
}

export interface Shift extends ShiftInput {
  id: number
}

export interface StopConfig {
  stopId: number
  shiftId: number
  isActive: boolean
  boys: number
  girls: number
}

export interface GeographyRow {
  stop: string
  route: string
}

export interface CountRow {
  stop: string
  boys: number
  girls: number
}

export interface Result {
  success: boolean
  error?: string
}

export interface CreateResult extends Result {
  id?: number
}

export interface GeographyImportResult extends Result {
  routesCreated?: number
  stopsCreated?: number
  stopsSkipped?: number
}

export interface CountImportResult extends Result {
  updated?: number
  notFound?: string[]
  /** Names that exist on more than one route, so no count was changed for them. */
  ambiguous?: string[]
}

export interface ListResult<T> {
  data: T[]
  error?: string
}

export type UpdateEvent = 'download-started' | 'download-progress' | 'download-complete' | 'download-failed'

export interface UpdateCheck {
  status: 'available' | 'current' | 'unavailable' | 'error'
  currentVersion: string
  availableVersion?: string
  error?: string
}

export type AudioClipType = 'GREETING' | 'ROUTE' | 'BUS' | 'GENDER'
export type RunGender = 'BOYS' | 'GIRLS' | 'MIXED'

export interface AudioClip {
  id: number
  type: AudioClipType
  /** Route id, bus number or gender. Null for the one greeting. */
  refId: string | null
  url: string
  durationMs: number
}

export interface SaveClipInput {
  type: AudioClipType
  refId: string | null
  buffer: ArrayBuffer
  durationMs: number
}

export interface StopTimestamp {
  stopId: number
  startMs: number
  endMs: number
}

/** The parts of an assigned bus that an announcement is built from. */
export interface AnnouncedBus {
  /** 2 when the bus runs this on a second trip. */
  trip?: number
  number: string
  gender?: string | null
  stands: { route?: string | null; name: string; originalName?: string; gender?: string | null }[]
}

export interface AnnouncementEntry {
  busNumber: string
  gender: RunGender
  busClipUrl: string | null
  genderClipUrl: string | null
}

export interface AnnouncementGroup {
  key: string
  routeName: string
  stopNames: string[]
  greetingClipUrl: string | null
  routeClipUrl: string | null
  /** Stretches of the route clip to play in order. Empty while a stop is unmarked. */
  routeSegments: { startMs: number; endMs: number }[]
  entries: AnnouncementEntry[]
  isComplete: boolean
}

export interface Announcements {
  groups: AnnouncementGroup[]
  /** Stands that match no stop on any route, so they cannot be announced. */
  unmatched: string[]
}
