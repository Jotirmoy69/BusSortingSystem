export type Shift = 'morning' | 'day' | 'college'

export interface Bus {
  number: string
  capacity: number
  isActive: boolean
}

export interface Stand {
  name: string
  boys: number
  /** Absent for the morning shift, which does not count genders separately. */
  girls?: number
}

export interface Route {
  name: string
  stands: Stand[]
  totalBoys: number
  totalGirls?: number
}

export interface Result {
  success: boolean
  error?: string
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
