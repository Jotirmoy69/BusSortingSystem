import { z } from 'zod'

export const id = z.number().int().positive()
export const count = z.number().int().min(0).max(100_000)
export const name = z.string().trim().min(1, 'A name is required').max(100)
export const optionalText = (length: number) =>
  z.string().trim().max(length).nullable().transform((value) => value || null)

/** Runs a handler and turns anything it throws into `{ success: false, error }`. */
export function guard<T extends object>(run: () => T): (T & { success: true }) | { success: false; error: string } {
  try {
    return { ...run(), success: true }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { success: false, error: error.issues.map((issue) => issue.message).join(', ') }
    }
    const message = (error as Error).message
    return { success: false, error: message.includes('UNIQUE constraint') ? 'That name is already used' : message }
  }
}

export function found(changed: boolean, what: string): object {
  if (!changed) throw new Error(`${what} not found`)
  return {}
}
