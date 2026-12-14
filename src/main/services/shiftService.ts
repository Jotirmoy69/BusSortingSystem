import { z } from 'zod'
import { SHIFT_TIME_FIELDS, type Shift, type ShiftTimeField } from '../../shared/types'
import { importRepo } from '../repositories/importRepo'
import { shiftRepo } from '../repositories/shiftRepo'
import { count, found, guard, id, name, optionalText } from './validate'

const time = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Times must be HH:MM')
  .nullable()

const shiftSchema = z
  .object({
    name,
    nameBn: optionalText(100),
    sortOrder: count,
    isActive: z.boolean(),
    ...(Object.fromEntries(SHIFT_TIME_FIELDS.map((field) => [field, time])) as Record<ShiftTimeField, typeof time>),
    countsByGender: z.boolean(),
    genderMode: z.enum(['COMBINED', 'SEPARATED', 'AUTO']),
    defaultOverload: count.max(500, 'Overload is at most 500'),
  })
  .refine((shift) => shift.countsByGender || shift.genderMode === 'COMBINED', {
    message: 'Boys and girls can only be separated when stops record them apart',
  })

const configSchema = z.object({ stopId: id, shiftId: id, isActive: z.boolean(), boys: count, girls: count })
const countRows = z.array(z.object({ stop: name, boys: count, girls: count })).min(1, 'Nothing to import')
const routeList = z
  .array(z.object({
    name,
    stands: z.array(z.object({ name, boys: count, girls: count.optional() })),
    totalBoys: count,
    totalGirls: count.optional(),
  }))
  .min(1, 'Nothing to import')

function existing(shiftId: unknown): Shift {
  const shift = shiftRepo.get(id.parse(shiftId))
  if (!shift) throw new Error('Shift not found')
  return shift
}

export const shiftService = {
  list: () => guard(() => ({ data: shiftRepo.list() })),
  create: (input: unknown) => guard(() => ({ id: shiftRepo.create(shiftSchema.parse(input)) })),
  update: (shiftId: unknown, input: unknown) =>
    guard(() => found(shiftRepo.update(id.parse(shiftId), shiftSchema.parse(input)), 'Shift')),
  remove: (shiftId: unknown) => guard(() => found(shiftRepo.remove(id.parse(shiftId)), 'Shift')),
  routes: (shiftId: unknown) => guard(() => ({ data: shiftRepo.routes(existing(shiftId)) })),
  stopConfigs: (shiftId: unknown) => guard(() => ({ data: shiftRepo.stopConfigs(existing(shiftId).id) })),
  upsertStopConfig: (input: unknown) =>
    guard(() => {
      shiftRepo.upsertStopConfig(configSchema.parse(input))
      return {}
    }),
  importRoutes: (shiftId: unknown, list: unknown) =>
    guard(() => ({ updated: importRepo.shiftRoutes(existing(shiftId).id, routeList.parse(list)) })),
  importCounts: (shiftId: unknown, rows: unknown) =>
    guard(() => importRepo.counts(existing(shiftId).id, countRows.parse(rows))),
}
