import { integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import type { TaskCategory } from '@/domain/categories';
import type { RequestStatus } from '@/domain/requests';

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
  /** Usuario anónimo de Supabase de esta persona (null hasta sincronizar). */
  userId: text('user_id'),
  /** Día de su última sincronización (0.89, QA3); lo apunta el servidor. */
  seenOn: text('seen_on'),
  /** Oculta su día de conexión (y entonces no ve el de los demás). */
  seenHidden: integer('seen_hidden', { mode: 'boolean' }).notNull().default(false),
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
  /** Quién la eliminó (0.92, QB2). */
  deletedBy: text('deleted_by'),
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
  /** Día fijado a mano en el calendario: manda sobre la frecuencia hasta que se haga. */
  pinnedDate: text('pinned_date'),
  /** Hora fijada (minutos desde las 00:00); su aviso pasa a esa hora. */
  pinnedMinutes: integer('pinned_minutes'),
  /** Pendiente del hogar: sin responsable a propósito (petición rechazada o caducada). */
  openToAll: integer('open_to_all', { mode: 'boolean' }).default(false),
  /** Tarea puntual: se hace una vez; la fecha, si la tiene, es `pinnedDate`. */
  oneOff: integer('one_off', { mode: 'boolean' }).default(false),
  /** Encadenada (espec. HU4.3): toca `afterDays` días después de hacer esta otra tarea. */
  afterTaskId: text('after_task_id'),
  afterDays: integer('after_days'),
  /** Días concretos (HU4.5): patrón de domain/recurrence.ts; null = cada N días. */
  recurrence: text('recurrence'),
  /** Momento del día (0.46): morning, afternoon o night; null = cuando sea. */
  dayPart: text('day_part'),
  /** Toda la casa (0.48): cuenta en cada habitación; los minutos son por habitación. */
  wholeHouse: integer('whole_house', { mode: 'boolean' }).default(false),
  /** Nota (0.63): cómo se hace o dónde está lo necesario; null = sin nota. */
  note: text('note'),
  /** Persona que la creó (0.68); null en las anteriores. Cuenta como «Organiza». */
  createdBy: text('created_by'),
  /** A quién le toca la próxima vez (tareas rotativas o fijas). */
  assignedMemberId: text('assigned_member_id'),
  /** Elegida a mano (0.84): el ajuste automático no la mueve hasta que se haga. */
  byHand: integer('by_hand', { mode: 'boolean' }).default(false),
  /** Tipo de tarea (0.84, RA5); null = sin tipo. */
  category: text('category').$type<TaskCategory>(),
  /** Día en que el ajuste automático le dio la tarea a quien la tiene (0.86, RV6). */
  autoOn: text('auto_on'),
  /** Quién la eliminó (0.92, QB2), para «Eliminadas hace poco». */
  /**
   * Duración puesta a mano (0.93): cuándo. Mientras no se cronometre después, `estMinutes` es la
   * de la persona; luego vuelve a mandar la mediana de lo medido.
   */
  estManualAt: text('est_manual_at'),
  /** Temporada (0.94, QC1): meses 1–12 en que toca, separados por comas; null = todo el año. */
  season: text('season'),
  /** «Quién puede hacerla» (0.101, SB6): ids separados por comas; null = todas. */
  eligibleMemberIds: text('eligible_member_ids'),
  /** Priorizada en Hoy (0.101, lienzo 38): cuándo; deja de estarlo al hacerla después. */
  prioritizedAt: text('prioritized_at'),
  /** En pausa (0.94, QC1) desde esta fecha: no toca ni cuenta hasta reactivarla. */
  pausedAt: text('paused_at'),
  /** Aparato del que es la tarea (0.98, MA). */
  applianceId: text('appliance_id'),
  deletedBy: text('deleted_by'),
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
  prevPinnedMinutes: integer('prev_pinned_minutes'),
  prevAssignedMemberId: text('prev_assigned_member_id'),
  /** Tarea de compra: lo que costó, en céntimos, y quién lo pagó (HU6.8). */
  costCents: integer('cost_cents'),
  paidBy: text('paid_by'),
  /** Varias personas pagan (0.102): «id:céntimos,…»; null = todo `paidBy`. */
  paidSplit: text('paid_split'),
  /** Quién dio las gracias por este registro (0.92, QB4): lista JSON de ids de persona. */
  thanks: text('thanks'),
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

/** Cambios locales pendientes de subir (los añaden triggers de SQLite). */
export const outbox = sqliteTable('outbox', {
  seq: integer('seq').primaryKey({ autoIncrement: true }),
  tableName: text('table_name').notNull(),
  /** Clave primaria como array JSON. */
  pk: text('pk').notNull(),
});

export const syncState = sqliteTable('sync_state', {
  id: integer('id').primaryKey(),
  applying: integer('applying').notNull().default(0),
  /** Marca del servidor hasta la que ya se ha bajado. */
  cursor: text('cursor'),
  lastSyncAt: text('last_sync_at'),
  lastError: text('last_error'),
});

/** Vacaciones del hogar (memberId null) o ausencia de una persona; días incluidos. */
export const absences = sqliteTable('absences', {
  id: text('id').primaryKey(),
  householdId: text('household_id')
    .notNull()
    .references(() => households.id),
  memberId: text('member_id'),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  /** 0.96 (AH): minuto de salida el primer día (null = todo el día). */
  startTime: integer('start_time'),
  /** 0.96 (AH): minuto de vuelta el último día (null = todo el día). */
  endTime: integer('end_time'),
  ...syncColumns,
});

/** Formulario inicial de una persona (id = id de la persona). */
export const profiles = sqliteTable('profiles', {
  id: text('id').primaryKey(),
  householdId: text('household_id')
    .notNull()
    .references(() => households.id),
  wakeMinutes: integer('wake_minutes'),
  sleepMinutes: integer('sleep_minutes'),
  /** Días fuera de casa (lunes = bit 0) y su horario. */
  awayMask: integer('away_mask').notNull().default(0),
  awayFrom: integer('away_from'),
  awayTo: integer('away_to'),
  teleworkMask: integer('telework_mask').notNull().default(0),
  /** JSON { "<título>": "like" | "avoid" }. */
  preferences: text('preferences').notNull().default('{}'),
  completedAt: text('completed_at'),
  ...syncColumns,
});

/** Ajustes del hogar (id = id del hogar). */
export const householdSettings = sqliteTable('household_settings', {
  id: text('id').primaryKey(),
  householdId: text('household_id')
    .notNull()
    .references(() => households.id),
  strictness: text('strictness').notNull().default('normal'),
  /** Admins elegidos por quien creó el hogar (JSON con ids de persona). Ver db/admin.ts. */
  adminMemberIds: text('admin_member_ids').default('[]'),
  /** Reparto del gasto: JSON {id de persona: porcentaje}; null = a partes iguales (HU6.9). */
  expenseShares: text('expense_shares'),
  /** Enlace de invitación del grupo de WhatsApp, Telegram o Signal del hogar (0.79). */
  groupLink: text('group_link'),
  /** Último día del ajuste automático del reparto (0.86, RV7). */
  autoRebalancedOn: text('auto_rebalanced_on'),
  /** Limpieza a fondo (0.97): plan en curso y cuántos acabados (JSON, `domain/deepClean.ts`). */
  deepClean: text('deep_clean'),
  /** Cómo repartimos (0.99, QE3): JSON {id de persona: porcentaje}; null = a partes iguales. */
  loadShares: text('load_shares'),
  /** Mensajes del hogar (0.104, CH0/CH6): null = apagados; 30, 90 o 365 días de conservación. */
  chatDays: integer('chat_days'),
  /** Orden lógico de las tareas (0.105, DL2 y DL4): JSON {off, own}, `domain/logicalOrder.ts`. */
  taskOrder: text('task_order'),
  /** Reto del hogar (0.107, GM3 B): JSON {id, start}, `domain/houseChallenge.ts`. */
  houseChallenge: text('house_challenge'),
  ...syncColumns,
});

/** Petición de hacer una tarea a otra persona (espec. HU6.5). */
export const taskRequests = sqliteTable('task_requests', {
  id: text('id').primaryKey(),
  householdId: text('household_id')
    .notNull()
    .references(() => households.id),
  taskId: text('task_id')
    .notNull()
    .references(() => tasks.id),
  fromMemberId: text('from_member_id').notNull(),
  toMemberId: text('to_member_id').notNull(),
  status: text('status').$type<RequestStatus>().notNull().default('open'),
  expiresAt: text('expires_at').notNull(),
  respondedAt: text('responded_at'),
  ...syncColumns,
});

/** Reparto de la semana: quién hará una vez concreta de una tarea (id = «tarea:día»). */
export const planOverrides = sqliteTable('plan_overrides', {
  id: text('id').primaryKey(),
  householdId: text('household_id')
    .notNull()
    .references(() => households.id),
  taskId: text('task_id')
    .notNull()
    .references(() => tasks.id),
  onDate: text('on_date').notNull(),
  memberId: text('member_id').notNull(),
  ...syncColumns,
});

/**
 * Gastos del hogar apuntados a mano (HU6.9) y pagos entre personas para saldar: un pago lleva
 * `toMemberId` y no suma al total, solo pasa saldo de quien paga a quien recibe.
 */
export const expenses = sqliteTable('expenses', {
  id: text('id').primaryKey(),
  householdId: text('household_id')
    .notNull()
    .references(() => households.id),
  spentOn: text('spent_on').notNull(),
  concept: text('concept').notNull(),
  costCents: integer('cost_cents').notNull(),
  paidBy: text('paid_by').notNull(),
  /** Varias personas pagan (0.102): «id:céntimos,…»; null = todo `paidBy`. */
  paidSplit: text('paid_split'),
  toMemberId: text('to_member_id'),
  ...syncColumns,
});

/** Pasos de una tarea (HU4.6): lista opcional que se marca mientras se hace. */
export const taskSteps = sqliteTable('task_steps', {
  id: text('id').primaryKey(),
  householdId: text('household_id')
    .notNull()
    .references(() => households.id),
  taskId: text('task_id').notNull(),
  title: text('title').notNull(),
  position: integer('position').notNull(),
  /** Marcado en la vez en curso; se quita al completar la tarea. */
  checkedAt: text('checked_at'),
  ...syncColumns,
});

/**
 * Tareas quitadas de hoy con su motivo (0.44): no se hacen esta vez y vuelven en su siguiente
 * vez, contando desde `day`. `due` es cuándo tocaba. Se siguen en Estadísticas.
 */
export const taskSkips = sqliteTable('task_skips', {
  id: text('id').primaryKey(),
  householdId: text('household_id')
    .notNull()
    .references(() => households.id),
  taskId: text('task_id').notNull(),
  memberId: text('member_id').notNull(),
  day: text('day').notNull(),
  due: text('due').notNull(),
  reason: text('reason').notNull(),
  note: text('note'),
  ...syncColumns,
});

/**
 * Aparatos de la casa (0.98, MA): su ficha opcional. Sus revisiones son tareas normales con
 * `tasks.appliance_id`.
 */
export const appliances = sqliteTable('appliances', {
  id: text('id').primaryKey(),
  householdId: text('household_id')
    .notNull()
    .references(() => households.id),
  roomId: text('room_id'),
  /** Del catálogo (`domain/appliances.ts`) u «otro». */
  kind: text('kind').notNull(),
  name: text('name').notNull(),
  brand: text('brand'),
  model: text('model'),
  boughtOn: text('bought_on'),
  warrantyUntil: text('warranty_until'),
  note: text('note'),
  ...syncColumns,
});

/**
 * Lo que no se ve (0.99, QE1): algo hecho que no era una tarea («Pedir cita del pediatra»).
 * Cuenta en la carga del reparto (intensidad normal) y en el resumen semanal.
 */
export const extraWork = sqliteTable('extra_work', {
  id: text('id').primaryKey(),
  householdId: text('household_id')
    .notNull()
    .references(() => households.id),
  memberId: text('member_id').notNull(),
  title: text('title').notNull(),
  minutes: integer('minutes').notNull(),
  /** Tipo (`domain/categories.ts`) o null. */
  category: text('category'),
  doneOn: text('done_on').notNull(),
  ...syncColumns,
});

/**
 * Cuenta conjunta (0.102, lienzo 40): atajo de «¿Quién pagó?» que marca a sus titulares con su
 * reparto. No tiene saldo propio; cada gasto guarda lo que puso cada persona.
 */
export const jointAccounts = sqliteTable('joint_accounts', {
  id: text('id').primaryKey(),
  householdId: text('household_id')
    .notNull()
    .references(() => households.id),
  name: text('name').notNull(),
  /** Titulares: ids separados por comas (2 o más). */
  memberIds: text('member_ids').notNull(),
  /** Porcentajes en el mismo orden, separados por comas; null = a partes iguales. */
  percents: text('percents'),
  ...syncColumns,
});

/** Mensaje del hilo del hogar (0.104, lienzo 43). Nadie lo edita; borrarlo vacía el texto. */
export const messages = sqliteTable('messages', {
  id: text('id').primaryKey(),
  householdId: text('household_id')
    .notNull()
    .references(() => households.id),
  memberId: text('member_id').notNull(),
  /** De 1 a 500 caracteres; vacío si se borró. */
  body: text('body').notNull(),
  /** Tarea de la que se habla (tarjeta en el mensaje); null = ninguna. */
  taskId: text('task_id'),
  /** Quién lo borró: su autor o quien administra (lo oculta). */
  deletedBy: text('deleted_by'),
  ...syncColumns,
});

/** Ajustes solo de este móvil. */
export const localSettings = sqliteTable('local_settings', {
  key: text('key').primaryKey(),
  value: text('value'),
});

/** Registro de errores y eventos de este móvil (lib/log.ts). No se sincroniza. */
export const appLog = sqliteTable('app_log', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  at: text('at').notNull(),
  level: text('level').notNull(),
  source: text('source').notNull(),
  message: text('message').notNull(),
  detail: text('detail'),
});

export const schema = {
  appliances,
  jointAccounts,
  messages,
  extraWork,
  taskRequests,
  planOverrides,
  expenses,
  taskSteps,
  taskSkips,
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
  outbox,
  syncState,
  absences,
  profiles,
  householdSettings,
  localSettings,
  appLog,
};
