import { sqliteTable, text, integer, unique } from 'drizzle-orm/sqlite-core'

export const buses = sqliteTable('buses', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  number: text('number').notNull().unique(),
  capacity: integer('capacity').notNull(),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
})

export const routes = sqliteTable('routes', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  shift: text('shift', { enum: ['morning', 'day', 'college'] }).notNull(),
  name: text('name').notNull(),
}, (t) => ({
  uniqueShiftName: unique().on(t.shift, t.name),
}))

export const stands = sqliteTable('stands', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  routeId: integer('route_id').notNull().references(() => routes.id, { onDelete: 'cascade' }),
  position: integer('position').notNull(),
  name: text('name').notNull(),
  boys: integer('boys').notNull(),
  girls: integer('girls'),
})

export const schema = { buses, routes, stands }
