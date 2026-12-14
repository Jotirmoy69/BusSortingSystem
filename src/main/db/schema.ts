import { sqliteTable, text, integer, unique } from 'drizzle-orm/sqlite-core'
import { ROUTE_COLORS } from '../../shared/types'

const id = () => integer('id').primaryKey({ autoIncrement: true })
const flag = (name: string) => integer(name, { mode: 'boolean' }).notNull().default(true)

export const buses = sqliteTable('buses', {
  id: id(),
  number: text('number').notNull().unique(),
  capacity: integer('capacity').notNull(),
  isActive: flag('is_active'),
})

export const routes = sqliteTable('routes', {
  id: id(),
  name: text('name').notNull().unique(),
  nameBn: text('name_bn'),
  color: text('color', { enum: ROUTE_COLORS }).notNull().default('blue'),
  isActive: flag('is_active'),
  notes: text('notes'),
  inboundMinutes: integer('inbound_minutes').notNull().default(0),
  outboundMinutes: integer('outbound_minutes').notNull().default(0),
})

export const stops = sqliteTable('stops', {
  id: id(),
  routeId: integer('route_id').notNull().references(() => routes.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  nameBn: text('name_bn'),
  position: integer('position').notNull(),
  isActive: flag('is_active'),
})

export const shifts = sqliteTable('shifts', {
  id: id(),
  name: text('name').notNull().unique(),
  nameBn: text('name_bn'),
  sortOrder: integer('sort_order').notNull().default(1),
  isActive: flag('is_active'),
  inboundDepartSchool: text('inbound_depart_school'),
  inboundArriveStops: text('inbound_arrive_stops'),
  inboundArriveSchool: text('inbound_arrive_school'),
  schoolStartTime: text('school_start_time'),
  schoolEndTime: text('school_end_time'),
  outboundDepartSchool: text('outbound_depart_school'),
  outboundArriveStops: text('outbound_arrive_stops'),
  countsByGender: flag('counts_by_gender'),
  genderMode: text('gender_mode', { enum: ['COMBINED', 'SEPARATED', 'AUTO'] }).notNull().default('COMBINED'),
  defaultOverload: integer('default_overload').notNull().default(0),
})

export const stopConfigs = sqliteTable('stop_configs', {
  id: id(),
  stopId: integer('stop_id').notNull().references(() => stops.id, { onDelete: 'cascade' }),
  shiftId: integer('shift_id').notNull().references(() => shifts.id, { onDelete: 'cascade' }),
  isActive: flag('is_active'),
  boys: integer('boys').notNull().default(0),
  girls: integer('girls').notNull().default(0),
}, (t) => ({
  uniqueStopShift: unique().on(t.stopId, t.shiftId),
}))

export const schema = { buses, routes, stops, shifts, stopConfigs }
