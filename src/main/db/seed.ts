import { emptyShiftTimes, type ShiftInput } from '../../shared/types'

const base = { ...emptyShiftTimes, nameBn: null, isActive: true }

/** The shifts a fresh install starts with. All of them can be edited or deleted. */
export const defaultShifts: ShiftInput[] = [
  { ...base, name: 'Morning', sortOrder: 1, countsByGender: false, genderMode: 'COMBINED', defaultOverload: 27 },
  { ...base, name: 'Day', sortOrder: 2, countsByGender: true, genderMode: 'SEPARATED', defaultOverload: 10 },
  { ...base, name: 'College', sortOrder: 3, countsByGender: true, genderMode: 'SEPARATED', defaultOverload: 10 },
]
