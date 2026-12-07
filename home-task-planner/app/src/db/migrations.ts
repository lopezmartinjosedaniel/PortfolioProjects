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
