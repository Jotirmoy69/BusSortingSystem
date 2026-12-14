import type { PrintToPDFOptions } from 'electron'

export function buildAssignmentReport(input: { shift: string; buses: unknown[]; logo: string; date?: Date }): string
export const reportPrintOptions: PrintToPDFOptions
