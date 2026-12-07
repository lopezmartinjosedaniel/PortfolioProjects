/**
 * Migraciones SQL, en orden. Cada migración es una lista de sentencias.
 * La versión aplicada se guarda en `PRAGMA user_version`.
 * Nunca se edita una migración publicada: se añade una nueva.
 */
const sync = `created_at TEXT NOT NULL, updated_at TEXT NOT NULL, server_updated_at TEXT, deleted_at TEXT`;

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
