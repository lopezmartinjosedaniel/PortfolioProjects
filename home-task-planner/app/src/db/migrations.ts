/**
 * Migraciones SQL, en orden. Cada migración es una lista de sentencias.
 * La versión aplicada se guarda en `PRAGMA user_version`.
 * Nunca se edita una migración publicada: se añade una nueva.
 */
const sync = `created_at TEXT NOT NULL, updated_at TEXT NOT NULL, server_updated_at TEXT, deleted_at TEXT`;

/** Tablas que se sincronizan con el servidor y su clave primaria. */
export const SYNCED_TABLES: { name: string; pk: string[] }[] = [
  { name: 'households', pk: ['id'] },
  { name: 'members', pk: ['id'] },
  { name: 'rooms', pk: ['id'] },
  { name: 'tasks', pk: ['id'] },
  { name: 'completions', pk: ['id'] },
  { name: 'completion_members', pk: ['completion_id', 'member_id'] },
  { name: 'task_reminders', pk: ['id'] },
  { name: 'routines', pk: ['id'] },
  { name: 'routine_tasks', pk: ['id'] },
  { name: 'absences', pk: ['id'] },
  { name: 'profiles', pk: ['id'] },
  { name: 'household_settings', pk: ['id'] },
  { name: 'task_requests', pk: ['id'] },
  { name: 'plan_overrides', pk: ['id'] },
  { name: 'expenses', pk: ['id'] },
  { name: 'task_steps', pk: ['id'] },
  { name: 'task_skips', pk: ['id'] },
  { name: 'appliances', pk: ['id'] },
  { name: 'extra_work', pk: ['id'] },
  { name: 'joint_accounts', pk: ['id'] },
  { name: 'messages', pk: ['id'] },
];

function outboxTriggers({ name, pk }: { name: string; pk: string[] }): string[] {
  const key = `json_array(${pk.map((c) => `NEW.${c}`).join(', ')})`;
  const when = `WHEN (SELECT applying FROM sync_state WHERE id = 1) = 0`;
  return ['INSERT', 'UPDATE'].map(
    (event) =>
      `CREATE TRIGGER outbox_${name}_${event.toLowerCase()} AFTER ${event} ON ${name} ${when} BEGIN INSERT INTO outbox (table_name, pk) VALUES ('${name}', ${key}); END`,
  );
}

export const MIGRATIONS: string[][] = [
  [
    `CREATE TABLE households (id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, ${sync})`,
    `CREATE TABLE members (id TEXT PRIMARY KEY NOT NULL, household_id TEXT NOT NULL REFERENCES households(id), name TEXT NOT NULL, color TEXT NOT NULL, is_me INTEGER NOT NULL DEFAULT 0, ${sync})`,
    `CREATE TABLE rooms (id TEXT PRIMARY KEY NOT NULL, household_id TEXT NOT NULL REFERENCES households(id), name TEXT NOT NULL, type TEXT NOT NULL, sort_order INTEGER NOT NULL DEFAULT 0, ${sync})`,
    `CREATE TABLE tasks (id TEXT PRIMARY KEY NOT NULL, household_id TEXT NOT NULL REFERENCES households(id), room_id TEXT NOT NULL REFERENCES rooms(id), title TEXT NOT NULL, frequency_days INTEGER NOT NULL CHECK (frequency_days > 0), intensity INTEGER NOT NULL CHECK (intensity BETWEEN 1 AND 3), mode TEXT NOT NULL DEFAULT 'rotating', fixed_member_id TEXT, est_minutes INTEGER NOT NULL, start_date TEXT NOT NULL, postponed_until TEXT, pinned_date TEXT, ${sync})`,
    `CREATE TABLE completions (id TEXT PRIMARY KEY NOT NULL, household_id TEXT NOT NULL REFERENCES households(id), task_id TEXT NOT NULL REFERENCES tasks(id), done_on TEXT NOT NULL, completed_at TEXT NOT NULL, minutes INTEGER NOT NULL, timed INTEGER NOT NULL DEFAULT 0, is_joint INTEGER NOT NULL DEFAULT 0, prev_postponed_until TEXT, prev_pinned_date TEXT, ${sync})`,
    `CREATE TABLE completion_members (completion_id TEXT NOT NULL REFERENCES completions(id), member_id TEXT NOT NULL REFERENCES members(id), PRIMARY KEY (completion_id, member_id))`,
    `CREATE INDEX idx_tasks_room ON tasks(room_id)`,
    `CREATE INDEX idx_completions_task ON completions(task_id, done_on)`,
  ],
  // 2 · Fase 2: avisos, rutinas y temporizador.
  [
    `ALTER TABLE members ADD COLUMN default_reminder_minutes INTEGER`,
    `CREATE TABLE task_reminders (id TEXT PRIMARY KEY NOT NULL, household_id TEXT NOT NULL REFERENCES households(id), task_id TEXT NOT NULL REFERENCES tasks(id), member_id TEXT NOT NULL REFERENCES members(id), time_minutes INTEGER NOT NULL CHECK (time_minutes BETWEEN 0 AND 1439), ${sync})`,
    `CREATE TABLE routines (id TEXT PRIMARY KEY NOT NULL, household_id TEXT NOT NULL REFERENCES households(id), name TEXT NOT NULL, time_minutes INTEGER CHECK (time_minutes BETWEEN 0 AND 1439), days_mask INTEGER NOT NULL CHECK (days_mask BETWEEN 0 AND 127), owner_member_id TEXT REFERENCES members(id), enabled INTEGER NOT NULL DEFAULT 1, ${sync})`,
    `CREATE TABLE routine_tasks (id TEXT PRIMARY KEY NOT NULL, household_id TEXT NOT NULL REFERENCES households(id), routine_id TEXT NOT NULL REFERENCES routines(id), task_id TEXT NOT NULL REFERENCES tasks(id), position INTEGER NOT NULL, ${sync})`,
    `CREATE TABLE active_timer (id TEXT PRIMARY KEY NOT NULL, member_id TEXT NOT NULL, task_id TEXT NOT NULL, routine_id TEXT, started_at INTEGER NOT NULL, paused_at INTEGER, paused_ms INTEGER NOT NULL DEFAULT 0)`,
    `CREATE INDEX idx_task_reminders_task ON task_reminders(task_id, member_id)`,
    `CREATE INDEX idx_routine_tasks_routine ON routine_tasks(routine_id, position)`,
  ],
  // 3 · Fase 3: pareja, reparto y sincronización.
  [
    `ALTER TABLE members ADD COLUMN user_id TEXT`,
    `ALTER TABLE tasks ADD COLUMN assigned_member_id TEXT`,
    `ALTER TABLE completions ADD COLUMN prev_assigned_member_id TEXT`,
    // Cola de cambios locales pendientes de subir. La rellenan los triggers.
    `CREATE TABLE outbox (seq INTEGER PRIMARY KEY AUTOINCREMENT, table_name TEXT NOT NULL, pk TEXT NOT NULL)`,
    // applying = 1 mientras se aplican cambios bajados del servidor: no vuelven a la cola.
    `CREATE TABLE sync_state (id INTEGER PRIMARY KEY CHECK (id = 1), applying INTEGER NOT NULL DEFAULT 0, cursor TEXT, last_sync_at TEXT, last_error TEXT)`,
    `INSERT INTO sync_state (id, applying) VALUES (1, 0)`,
    // Las tablas que existían en la migración 3 (no cambia aunque se añadan más).
    ...SYNCED_TABLES.slice(0, 9).flatMap(outboxTriggers),
  ],
  // 4 · Fase 4: hora fijada al planificar en el calendario.
  [
    `ALTER TABLE tasks ADD COLUMN pinned_minutes INTEGER CHECK (pinned_minutes BETWEEN 0 AND 1439)`,
    `ALTER TABLE completions ADD COLUMN prev_pinned_minutes INTEGER`,
  ],
  // 5 · Fase 5: ausencias y vacaciones, formulario inicial, ajustes y copia de seguridad.
  [
    `CREATE TABLE absences (id TEXT PRIMARY KEY NOT NULL, household_id TEXT NOT NULL REFERENCES households(id), member_id TEXT, start_date TEXT NOT NULL, end_date TEXT NOT NULL, ${sync}, CHECK (end_date >= start_date))`,
    `CREATE TABLE profiles (id TEXT PRIMARY KEY NOT NULL, household_id TEXT NOT NULL REFERENCES households(id), wake_minutes INTEGER, sleep_minutes INTEGER, away_mask INTEGER NOT NULL DEFAULT 0, away_from INTEGER, away_to INTEGER, telework_mask INTEGER NOT NULL DEFAULT 0, preferences TEXT NOT NULL DEFAULT '{}', completed_at TEXT, ${sync})`,
    `CREATE TABLE household_settings (id TEXT PRIMARY KEY NOT NULL, household_id TEXT NOT NULL REFERENCES households(id), strictness TEXT NOT NULL DEFAULT 'normal', ${sync})`,
    // Ajustes solo de este móvil (copia de seguridad): no se sincronizan.
    `CREATE TABLE local_settings (key TEXT PRIMARY KEY NOT NULL, value TEXT)`,
    ...['absences', 'profiles', 'household_settings'].flatMap((name) =>
      outboxTriggers({ name, pk: ['id'] }),
    ),
  ],
  // 6 · Peticiones: pedir a otra persona que haga una tarea; «pendiente del hogar».
  [
    // 1 = sin responsable a propósito (petición rechazada o caducada): no se reasigna sola.
    `ALTER TABLE tasks ADD COLUMN open_to_all INTEGER DEFAULT 0`,
    `CREATE TABLE task_requests (id TEXT PRIMARY KEY NOT NULL, household_id TEXT NOT NULL REFERENCES households(id), task_id TEXT NOT NULL REFERENCES tasks(id), from_member_id TEXT NOT NULL, to_member_id TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open', expires_at TEXT NOT NULL, responded_at TEXT, ${sync})`,
    `CREATE INDEX idx_task_requests_task ON task_requests(task_id, status)`,
    ...outboxTriggers({ name: 'task_requests', pk: ['id'] }),
  ],
  // 7 · Tareas puntuales: se hacen una vez (con fecha opcional en pinned_date) y desaparecen.
  [`ALTER TABLE tasks ADD COLUMN one_off INTEGER DEFAULT 0`],
  // 8 · Registro de errores y eventos de este móvil (no se sincroniza).
  [
    `CREATE TABLE app_log (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, level TEXT NOT NULL, source TEXT NOT NULL, message TEXT NOT NULL, detail TEXT)`,
  ],
  // 9 · Admins que elige quien creó el hogar (JSON con ids de persona).
  [`ALTER TABLE household_settings ADD COLUMN admin_member_ids TEXT DEFAULT '[]'`],
  // 10 · Reparto de la semana: quién hará una vez concreta de una tarea, elegido a mano.
  [
    `CREATE TABLE plan_overrides (id TEXT PRIMARY KEY NOT NULL, household_id TEXT NOT NULL REFERENCES households(id), task_id TEXT NOT NULL REFERENCES tasks(id), on_date TEXT NOT NULL, member_id TEXT NOT NULL, ${sync})`,
    `CREATE INDEX idx_plan_overrides_task ON plan_overrides(task_id, on_date)`,
    ...outboxTriggers({ name: 'plan_overrides', pk: ['id'] }),
  ],
  // 11 · Tareas encadenadas: tocan N días después de hacer otra (lavadora → tendedero).
  [
    `ALTER TABLE tasks ADD COLUMN after_task_id TEXT`,
    `ALTER TABLE tasks ADD COLUMN after_days INTEGER`,
  ],
  // 12 · Gastos de la compra: importe en céntimos y quién pagó.
  [
    `ALTER TABLE completions ADD COLUMN cost_cents INTEGER`,
    `ALTER TABLE completions ADD COLUMN paid_by TEXT`,
  ],
  // 13 · Tareas en días concretos: patrón («los martes y viernes», ver domain/recurrence.ts).
  [`ALTER TABLE tasks ADD COLUMN recurrence TEXT`],
  // 14 · Gastos del hogar y pagos para saldar; reparto del gasto en porcentajes.
  [
    `CREATE TABLE expenses (id TEXT PRIMARY KEY NOT NULL, household_id TEXT NOT NULL REFERENCES households(id), spent_on TEXT NOT NULL, concept TEXT NOT NULL, cost_cents INTEGER NOT NULL, paid_by TEXT NOT NULL, to_member_id TEXT, ${sync})`,
    `CREATE INDEX idx_expenses_month ON expenses(spent_on)`,
    ...outboxTriggers({ name: 'expenses', pk: ['id'] }),
    `ALTER TABLE household_settings ADD COLUMN expense_shares TEXT`,
  ],
  // 15 · Pasos de una tarea (HU4.6); checked_at es la marca de la vez en curso.
  [
    `CREATE TABLE task_steps (id TEXT PRIMARY KEY NOT NULL, household_id TEXT NOT NULL REFERENCES households(id), task_id TEXT NOT NULL, title TEXT NOT NULL, position INTEGER NOT NULL, checked_at TEXT, ${sync})`,
    `CREATE INDEX idx_task_steps_task ON task_steps(task_id)`,
    ...outboxTriggers({ name: 'task_steps', pk: ['id'] }),
  ],
  // 16 · Tareas quitadas de hoy con su motivo (0.44): vuelven en su siguiente vez.
  [
    `CREATE TABLE task_skips (id TEXT PRIMARY KEY NOT NULL, household_id TEXT NOT NULL REFERENCES households(id), task_id TEXT NOT NULL, member_id TEXT NOT NULL, day TEXT NOT NULL, due TEXT NOT NULL, reason TEXT NOT NULL CHECK (reason IN ('no_time', 'not_needed', 'other')), note TEXT, ${sync})`,
    `CREATE INDEX idx_task_skips_task ON task_skips(task_id, day)`,
    ...outboxTriggers({ name: 'task_skips', pk: ['id'] }),
  ],
  // 17 · Momento del día de una tarea (0.46): mañana, tarde o noche; null = cuando sea.
  [
    `ALTER TABLE tasks ADD COLUMN day_part TEXT CHECK (day_part IN ('morning', 'afternoon', 'night'))`,
  ],
  // 18 · Tareas de toda la casa (0.48): una sola tarea que cuenta en cada habitación; room_id
  // guarda una habitación cualquiera (la ven así las versiones anteriores).
  [`ALTER TABLE tasks ADD COLUMN whole_house INTEGER DEFAULT 0`],
  // 19 · Nota de la tarea (0.63): «cómo se hace», «dónde está el producto».
  [`ALTER TABLE tasks ADD COLUMN note TEXT`],
  // 20 · Quién creó la tarea (0.68): «Organiza» en el reparto de Estadísticas.
  [`ALTER TABLE tasks ADD COLUMN created_by TEXT`],
  // 21 · Rendimiento con mucho historial (D8, 0.71): Hoy, el widget, el calendario y las
  // estadísticas buscan registros por día; sin índice recorrían la tabla entera.
  [`CREATE INDEX idx_completions_day ON completions(done_on)`],
  // 22 · Grupo del hogar (0.79): enlace al grupo de WhatsApp, Telegram o Signal; sin mensajes.
  [`ALTER TABLE household_settings ADD COLUMN group_link TEXT`],
  // 23 · Reparto automático (0.84): persona elegida a mano (el ajuste diario no la mueve) y
  // tipo de tarea (RA5).
  [
    `ALTER TABLE tasks ADD COLUMN by_hand INTEGER DEFAULT 0`,
    `ALTER TABLE tasks ADD COLUMN category TEXT CHECK (category IN ('limpieza', 'cocina', 'ropa', 'orden', 'compras', 'exterior', 'mascotas', 'mantenimiento'))`,
  ],
  // 24 · Revisión del reparto (0.86): día del cambio automático («Nueva para ti») y último
  // ajuste automático del hogar (un solo móvil al día).
  [
    `ALTER TABLE tasks ADD COLUMN auto_on TEXT`,
    `ALTER TABLE household_settings ADD COLUMN auto_rebalanced_on TEXT`,
  ],
  // 25 · Conexión de cada persona (0.89, QA3): el día de su última sincronización (lo apunta el
  // servidor) y si lo oculta.
  [
    `ALTER TABLE members ADD COLUMN seen_on TEXT`,
    `ALTER TABLE members ADD COLUMN seen_hidden INTEGER NOT NULL DEFAULT 0`,
  ],
  // 26 · Recuperar lo eliminado y dar las gracias (0.92, QB2 y QB4): quién eliminó una tarea o
  // una habitación, y quién dio las gracias por un registro (lista JSON de ids de persona).
  [
    `ALTER TABLE tasks ADD COLUMN deleted_by TEXT`,
    `ALTER TABLE rooms ADD COLUMN deleted_by TEXT`,
    `ALTER TABLE completions ADD COLUMN thanks TEXT`,
  ],
  // 27 · Duración puesta a mano (0.93, DE1–DE3): cuándo se puso. Vale hasta que se cronometre.
  [`ALTER TABLE tasks ADD COLUMN est_manual_at TEXT`],
  // 28 · Temporada y pausa (0.94, QC1): meses en que toca y cuándo se pausó.
  [`ALTER TABLE tasks ADD COLUMN season TEXT`, `ALTER TABLE tasks ADD COLUMN paused_at TEXT`],
  // 29 (0.96, AH): ausencias por horas (minuto de salida el primer día y de vuelta el último).
  [
    `ALTER TABLE absences ADD COLUMN start_time INTEGER`,
    `ALTER TABLE absences ADD COLUMN end_time INTEGER`,
  ],
  // 30 · Limpieza a fondo (0.97, LF): plan en curso y cuántos acabados (JSON).
  [`ALTER TABLE household_settings ADD COLUMN deep_clean TEXT`],
  // 31 · Mantenimiento (0.98, MA): aparatos con su ficha y de qué aparato es cada tarea.
  [
    `CREATE TABLE appliances (id TEXT PRIMARY KEY NOT NULL, household_id TEXT NOT NULL REFERENCES households(id), room_id TEXT, kind TEXT NOT NULL, name TEXT NOT NULL, brand TEXT, model TEXT, bought_on TEXT, warranty_until TEXT, note TEXT, ${sync})`,
    ...outboxTriggers({ name: 'appliances', pk: ['id'] }),
    `ALTER TABLE tasks ADD COLUMN appliance_id TEXT`,
  ],
  // 32 · Lo que no se ve y cómo repartimos (0.99, QE1 y QE3): lo hecho que no era una tarea y
  // el porcentaje acordado de cada persona en el reparto (JSON).
  [
    `CREATE TABLE extra_work (id TEXT PRIMARY KEY NOT NULL, household_id TEXT NOT NULL REFERENCES households(id), member_id TEXT NOT NULL, title TEXT NOT NULL, minutes INTEGER NOT NULL, category TEXT, done_on TEXT NOT NULL, ${sync})`,
    ...outboxTriggers({ name: 'extra_work', pk: ['id'] }),
    `ALTER TABLE household_settings ADD COLUMN load_shares TEXT`,
  ],
  // 33 · Quién puede hacerla (0.101, lienzo 36, SB6): ids separados por comas; null = todas.
  [`ALTER TABLE tasks ADD COLUMN eligible_member_ids TEXT`],
  // 34 · Priorizar en Hoy (0.101, lienzo 38): cuándo se priorizó; null = sin prioridad.
  [`ALTER TABLE tasks ADD COLUMN prioritized_at TEXT`],
  // 35 · Varias personas pagan y cuentas conjuntas (0.102, lienzo 40): lo que puso cada persona
  // («id:céntimos,…»; null = todo `paid_by`) y las cuentas con sus titulares y su reparto.
  [
    `ALTER TABLE completions ADD COLUMN paid_split TEXT`,
    `ALTER TABLE expenses ADD COLUMN paid_split TEXT`,
    `CREATE TABLE joint_accounts (id TEXT PRIMARY KEY NOT NULL, household_id TEXT NOT NULL REFERENCES households(id), name TEXT NOT NULL, member_ids TEXT NOT NULL, percents TEXT, ${sync})`,
    ...outboxTriggers({ name: 'joint_accounts', pk: ['id'] }),
  ],
  // 36 · Mensajes del hogar (0.104, lienzo 43): un hilo por hogar; `chat_days` null = apagados.
  [
    `CREATE TABLE messages (id TEXT PRIMARY KEY NOT NULL, household_id TEXT NOT NULL REFERENCES households(id), member_id TEXT NOT NULL, body TEXT NOT NULL, task_id TEXT, deleted_by TEXT, ${sync})`,
    `CREATE INDEX messages_by_task ON messages (task_id)`,
    ...outboxTriggers({ name: 'messages', pk: ['id'] }),
    `ALTER TABLE household_settings ADD COLUMN chat_days INTEGER`,
  ],
  // 37 · Orden lógico de las tareas (0.105, lienzo 49.1): órdenes quitados y propios del hogar.
  [`ALTER TABLE household_settings ADD COLUMN task_order TEXT`],
  // 38 · Reto del hogar (0.107, lienzo 52.1, GM3 B): {id, start} del reto elegido.
  [`ALTER TABLE household_settings ADD COLUMN house_challenge TEXT`],
];

export type SqlRunner = {
  exec: (statement: string) => void;
  getUserVersion: () => number;
  setUserVersion: (version: number) => void;
  transaction: (fn: () => void) => void;
};

/** Aplica las migraciones pendientes. Devuelve la versión final. */
export function migrate(runner: SqlRunner): number {
  let version = runner.getUserVersion();
  for (let i = version; i < MIGRATIONS.length; i++) {
    runner.transaction(() => {
      for (const statement of MIGRATIONS[i]) runner.exec(statement);
      runner.setUserVersion(i + 1);
    });
    version = i + 1;
  }
  return version;
}
