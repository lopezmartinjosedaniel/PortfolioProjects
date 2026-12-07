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
  /** Hora de aviso por defecto (minutos desde las 00:00); null = solo avisos con hora propia. */
  defaultReminderMinutes: integer('default_reminder_minutes'),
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

/** Hora de aviso de una tarea para una persona (una como máximo). */
export const taskReminders = sqliteTable('task_reminders', {
  id: text('id').primaryKey(),
  householdId: text('household_id')
    .notNull()
    .references(() => households.id),
  taskId: text('task_id')
    .notNull()
    .references(() => tasks.id),
  memberId: text('member_id')
    .notNull()
    .references(() => members.id),
  timeMinutes: integer('time_minutes').notNull(),
  ...syncColumns,
});

export const routines = sqliteTable('routines', {
  id: text('id').primaryKey(),
  householdId: text('household_id')
    .notNull()
    .references(() => households.id),
  name: text('name').notNull(),
  /** Hora del aviso (minutos desde las 00:00); null = sin aviso. */
  timeMinutes: integer('time_minutes'),
  /** Días de la semana: lunes = bit 0 … domingo = bit 6. */
  daysMask: integer('days_mask').notNull(),
  /** Dueño: un miembro, o null si es de todo el hogar. */
  ownerMemberId: text('owner_member_id'),
  enabled: integer('enabled', { mode: 'boolean' }).notNull().default(true),
  ...syncColumns,
});

export const routineTasks = sqliteTable('routine_tasks', {
  id: text('id').primaryKey(),
  householdId: text('household_id')
    .notNull()
    .references(() => households.id),
  routineId: text('routine_id')
    .notNull()
    .references(() => routines.id),
  taskId: text('task_id')
    .notNull()
    .references(() => tasks.id),
  position: integer('position').notNull(),
  ...syncColumns,
});

/**
 * Temporizador en marcha en este móvil (como mucho uno). Solo local: no se sincroniza.
 * Se guardan instantes, no un contador, para que el tiempo sea correcto aunque se cierre la app.
 */
export const activeTimer = sqliteTable('active_timer', {
  id: text('id').primaryKey(),
  memberId: text('member_id').notNull(),
  taskId: text('task_id').notNull(),
  /** Rutina que se está recorriendo, si se inició desde el modo rutina. */
  routineId: text('routine_id'),
  startedAt: integer('started_at').notNull(),
  pausedAt: integer('paused_at'),
  pausedMs: integer('paused_ms').notNull().default(0),
});

export const schema = {
  households,
  members,
  rooms,
  tasks,
  completions,
  completionMembers,
  taskReminders,
  routines,
  routineTasks,
  activeTimer,
};
