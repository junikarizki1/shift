import { pgTable, serial, text, integer, boolean, date, timestamp, uniqueIndex, index } from 'drizzle-orm/pg-core'
import { relations } from 'drizzle-orm'

// Employees table
export const employees = pgTable('employees', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  sortOrder: integer('sort_order').notNull(),
  active: boolean('active').default(true).notNull(),
}, (table) => ({
  sortOrderIdx: index('employees_sort_order_idx').on(table.sortOrder),
  activeIdx: index('employees_active_idx').on(table.active),
}))

// Patterns table (version history)
export const patterns = pgTable('patterns', {
  id: serial('id').primaryKey(),
  employeeId: integer('employee_id').references(() => employees.id, { onDelete: 'cascade' }).notNull(),
  effectiveFrom: date('effective_from').notNull(),
  cycleStartDate: date('cycle_start_date').notNull(),
  pattern: text('pattern').array().notNull(), // Array of exactly 6 elements: 'P', 'S', or 'OFF'
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => ({
  employeeEffectiveUnique: uniqueIndex('patterns_employee_id_effective_from_unique').on(table.employeeId, table.effectiveFrom),
  employeeIdIdx: index('patterns_employee_id_idx').on(table.employeeId),
  effectiveFromIdx: index('patterns_effective_from_idx').on(table.effectiveFrom),
}))

// Overrides table
export const overrides = pgTable('overrides', {
  id: serial('id').primaryKey(),
  employeeId: integer('employee_id').references(() => employees.id, { onDelete: 'cascade' }).notNull(),
  date: date('date').notNull(),
  shift: text('shift').notNull(), // 'P', 'S', 'OFF', or 'CUTI'
  note: text('note'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => ({
  employeeDateUnique: uniqueIndex('overrides_employee_id_date_unique').on(table.employeeId, table.date),
  dateIdx: index('overrides_date_idx').on(table.date),
}))

// Settings table for admin PIN (optional)
export const settings = pgTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
})

// Relations
export const employeesRelations = relations(employees, ({ many }) => ({
  patterns: many(patterns),
  overrides: many(overrides),
}))

export const patternsRelations = relations(patterns, ({ one }) => ({
  employee: one(employees, {
    fields: [patterns.employeeId],
    references: [employees.id],
  }),
}))

export const overridesRelations = relations(overrides, ({ one }) => ({
  employee: one(employees, {
    fields: [overrides.employeeId],
    references: [employees.id],
  }),
}))