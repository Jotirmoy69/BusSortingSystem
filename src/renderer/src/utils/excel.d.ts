import type { CountRow, GeographyRow, Route } from '../../../shared/types'

export function readFirstSheetRows(file: File): Promise<unknown[][]>
export function rowsToRoutes(rows: unknown[][], options: { hasGirls: boolean }): Route[]
export function rowsToGeography(rows: unknown[][]): GeographyRow[]
export function rowsToShiftSheet(
  rows: unknown[][],
  options: { hasGirls: boolean },
): { kind: 'routes'; routes: Route[] } | { kind: 'counts'; rows: CountRow[] }
export function rowsToBuses(rows: unknown[][]): { number: string; capacity: number; isActive: boolean }[]
