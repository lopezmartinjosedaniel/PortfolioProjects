import { integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/** Columnas comunes para la sincronización (arquitectura §4). */
const syncColumns = {
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  serverUpdatedAt: text('server_updated_at'),
  deletedAt: text('deleted_at'),
};

export const households = sqliteTable('households', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  ...syncColumns,
});

export const members = sqliteTable('members', {
  id: text('id').primaryKey(),
  householdId: text('household_id')
    .notNull()
    .references(() => households.id),
  name: text('name').notNull(),
  color: text('color').notNull(),
  isMe: integer('is_me', { mode: 'boolean' }).notNull().default(false),
  ...syncColumns,
});

export const rooms = sqliteTable('rooms', {
  id: text('id').primaryKey(),
  householdId: text('household_id')
    .notNull()
    .references(() => households.id),
  name: text('name').notNull(),
  type: text('type').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  ...syncColumns,
});

export const tasks = sqliteTable('tasks', {
  id: text('id').primaryKey(),
  householdId: text('household_id')
    .notNull()
    .references(() => households.id),
  roomId: text('room_id')
    .notNull()
    .references(() => rooms.id),
  title: text('title').notNull(),
  frequencyDays: integer('frequency_days').notNull(),
  intensity: integer('intensity').notNull(),
  /** rotating · fixed · joint (reparto: fase 3). */
  mode: text('mode').notNull().default('rotating'),
  fixedMemberId: text('fixed_member_id'),
  estMinutes: integer('est_minutes').notNull(),
  /** Día en que se creó: si nunca se ha hecho, toca ese día. */
  startDate: text('start_date').notNull(),
  postponedUntil: text('postponed_until'),
  pinnedDate: text('pinned_date'),
  ...syncColumns,
});

export const completions = sqliteTable('completions', {
  id: text('id').primaryKey(),
  householdId: text('household_id')
    .notNull()
    .references(() => households.id),
  taskId: text('task_id')
    .notNull()
    .references(() => tasks.id),
  /** Día local en que se hizo ('YYYY-MM-DD'). */
  doneOn: text('done_on').notNull(),
  completedAt: text('completed_at').notNull(),
  minutes: integer('minutes').notNull(),
  timed: integer('timed', { mode: 'boolean' }).notNull().default(false),
  isJoint: integer('is_joint', { mode: 'boolean' }).notNull().default(false),
  /** Aplazamiento que tenía la tarea antes de completarla, para poder deshacer. */
  prevPostponedUntil: text('prev_postponed_until'),
  prevPinnedDate: text('prev_pinned_date'),
  ...syncColumns,
});

export const completionMembers = sqliteTable(
  'completion_members',
  {
    completionId: text('completion_id')
      .notNull()
      .references(() => completions.id),
    memberId: text('member_id')
      .notNull()
      .references(() => members.id),
  },
  (t) => [primaryKey({ columns: [t.completionId, t.memberId] })],
);

export const schema = { households, members, rooms, tasks, completions, completionMembers };
