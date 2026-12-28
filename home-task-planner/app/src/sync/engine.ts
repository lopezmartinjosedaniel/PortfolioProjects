import { sql } from 'drizzle-orm';

import { SYNCED_TABLES } from '@/db/migrations';
import type { Db } from '@/db/types';
import { withPrepared } from '@/db/prepared';
import { log } from '@/lib/log';

import { hasSaneDates } from './sanity';

/** Valor que SQLite acepta al enlazar (booleanos como 0/1; lo demás que no sea texto o número, JSON). */
function bindable(v: unknown): string | number | null {
  if (v === null || v === undefined) return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'string' || typeof v === 'number') return v;
  return JSON.stringify(v);
}

/** Una fila de una tabla sincronizada, con los nombres de columna de SQL. */
export type SyncRow = { table: string; row: Record<string, unknown> };

/** Lo que el motor necesita del servidor (Supabase en la app; uno falso en los tests). */
export interface SyncTransport {
  /** Sube cambios; el servidor aplica cada fila solo si es más reciente (gana el último). */
  push(rows: SyncRow[]): Promise<void>;
  /**
   * Filas cambiadas en el servidor desde `cursor`, y el nuevo cursor. Por páginas (0.90.4):
   * `next` dice dónde sigue; sin él, ya está todo.
   */
  pull(
    householdId: string,
    cursor: string | null,
    page?: unknown,
  ): Promise<{ rows: SyncRow[]; cursor: string | null; next?: unknown }>;
}

const TABLES = new Map(SYNCED_TABLES.map((t, i) => [t.name, { ...t, order: i }]));
/** Columnas que solo existen en este móvil y no se suben. */
const LOCAL_ONLY: Record<string, string[]> = { members: ['is_me'] };
const PUSH_BATCH = 200;
/** Páginas de bajada (1000 filas cada una): de sobra para un hogar en los límites. */
const MAX_PAGES = 1000;

type Raw = Record<string, unknown>;

function all(db: Db, query: ReturnType<typeof sql>): Raw[] {
  return db.all(query) as Raw[];
}

const columnCache = new WeakMap<Db, Map<string, string[]>>();
function columnsOf(db: Db, table: string): string[] {
  let cache = columnCache.get(db);
  if (!cache) {
    cache = new Map();
    columnCache.set(db, cache);
  }
  let cols = cache.get(table);
  if (!cols) {
    cols = all(db, sql.raw(`PRAGMA table_info(${table})`)).map((c) => String(c.name));
    cache.set(table, cols);
  }
  return cols;
}

function whereByPk(pk: string[], values: unknown[]) {
  return sql.join(
    pk.map((col, i) => sql`${sql.identifier(col)} = ${values[i]}`),
    sql` AND `,
  );
}

/** Cambios locales pendientes (sin duplicados) y hasta qué posición de la cola llegan. */
export function collectOutbox(db: Db, limit = PUSH_BATCH): { rows: SyncRow[]; upTo: number } {
  const queued = all(db, sql`SELECT seq, table_name, pk FROM outbox ORDER BY seq LIMIT ${limit}`);
  if (queued.length === 0) return { rows: [], upTo: 0 };
  const seen = new Set<string>();
  const rows: SyncRow[] = [];
  for (const q of queued) {
    const key = `${q.table_name}|${q.pk}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const table = TABLES.get(String(q.table_name));
    if (!table) continue;
    const values = JSON.parse(String(q.pk)) as unknown[];
    const [row] = all(
      db,
      sql`SELECT * FROM ${sql.identifier(table.name)} WHERE ${whereByPk(table.pk, values)}`,
    );
    if (!row) continue;
    for (const col of LOCAL_ONLY[table.name] ?? []) delete row[col];
    rows.push({ table: table.name, row });
  }
  rows.sort((a, b) => TABLES.get(a.table)!.order - TABLES.get(b.table)!.order);
  return { rows, upTo: Number(queued[queued.length - 1].seq) };
}

export function ackOutbox(db: Db, upTo: number) {
  db.run(sql`DELETE FROM outbox WHERE seq <= ${upTo}`);
}

export function pendingChanges(db: Db): number {
  return Number(all(db, sql`SELECT COUNT(*) AS n FROM outbox`)[0].n);
}

/** Pone en la cola todas las filas locales: al conectar por primera vez un hogar que ya existía. */
export function enqueueAll(db: Db) {
  for (const t of SYNCED_TABLES) {
    const key = `json_array(${t.pk.join(', ')})`;
    db.run(
      sql.raw(`INSERT INTO outbox (table_name, pk) SELECT '${t.name}', ${key} FROM ${t.name}`),
    );
  }
}

/**
 * Aplica filas bajadas del servidor sin volver a ponerlas en la cola.
 * Gana el último cambio: una fila local más reciente (por `updated_at`) no se sobrescribe.
 * `is_me` se calcula aquí: es la persona cuyo usuario es el de este móvil.
 */
export function applyRemote(db: Db, rows: SyncRow[], myUserId: string | null): number {
  const sorted = rows
    .filter((r) => TABLES.has(r.table))
    .sort((a, b) => TABLES.get(a.table)!.order - TABLES.get(b.table)!.order);
  let applied = 0;
  db.run(sql`UPDATE sync_state SET applying = 1 WHERE id = 1`);
  try {
    withPrepared(db, (prepare) =>
      db.transaction((tx) => {
        const t = tx as unknown as Db;
        for (const { table: name, row: incoming } of sorted) {
          const table = TABLES.get(name)!;
          const local = columnsOf(t, name);
          const row: Raw = {};
          for (const col of local) if (col in incoming) row[col] = incoming[col];
          if (name === 'members') row.is_me = myUserId !== null && row.user_id === myUserId ? 1 : 0;
          // Seguridad 0.90.3: una fecha mal formada podía colgar la app; esa fila no se guarda.
          if (!hasSaneDates(name, row)) {
            log.warn('sync', `Fila de ${name} con una fecha mal formada: no se guarda`);
            continue;
          }

          const pkValues = table.pk.map((c) => row[c]);
          // 0.90.4: con consultas preparadas que se reutilizan (unas 20 veces más rápido al bajar
          // un hogar grande). Sin acceso directo a la conexión, por drizzle como antes.
          if (prepare) {
            const cols = Object.keys(row);
            const hasUpdated = local.includes('updated_at');
            if (hasUpdated && 'updated_at' in row) {
              const existing = prepare(
                `SELECT updated_at FROM "${name}" WHERE ${table.pk.map((c) => `"${c}" = ?`).join(' AND ')}`,
              ).get(pkValues.map(bindable));
              if (existing && String(existing.updated_at) > String(row.updated_at)) continue;
            }
            const updatable = cols.filter((c) => !table.pk.includes(c));
            const quoted = cols.map((c) => `"${c}"`).join(', ');
            const text =
              `INSERT INTO "${name}" (${quoted}) VALUES (${cols.map(() => '?').join(', ')})` +
              (updatable.length === 0
                ? ' ON CONFLICT DO NOTHING'
                : ` ON CONFLICT (${table.pk.map((c) => `"${c}"`).join(', ')}) DO UPDATE SET ${updatable
                    .map((c) => `"${c}" = excluded."${c}"`)
                    .join(', ')}`);
            prepare(text).run(cols.map((c) => bindable(row[c])));
            applied++;
            continue;
          }
          const [existing] = all(
            t,
            sql`SELECT * FROM ${sql.identifier(name)} WHERE ${whereByPk(table.pk, pkValues)}`,
          );
          if (existing && 'updated_at' in existing && 'updated_at' in row) {
            if (String(existing.updated_at) > String(row.updated_at)) continue;
          }
          const cols = Object.keys(row);
          const insert = sql`INSERT INTO ${sql.identifier(name)} (${sql.join(
            cols.map((c) => sql.identifier(c)),
            sql`, `,
          )}) VALUES (${sql.join(
            cols.map((c) => sql`${row[c] as string | number | null}`),
            sql`, `,
          )})`;
          const updatable = cols.filter((c) => !table.pk.includes(c));
          const upsert =
            updatable.length === 0
              ? sql`${insert} ON CONFLICT DO NOTHING`
              : sql`${insert} ON CONFLICT (${sql.join(
                  table.pk.map((c) => sql.identifier(c)),
                  sql`, `,
                )}) DO UPDATE SET ${sql.join(
                  updatable.map((c) => sql`${sql.identifier(c)} = excluded.${sql.identifier(c)}`),
                  sql`, `,
                )}`;
          t.run(upsert);
          applied++;
        }
      }),
    );
  } finally {
    db.run(sql`UPDATE sync_state SET applying = 0 WHERE id = 1`);
  }
  return applied;
}

export type SyncState = {
  cursor: string | null;
  lastSyncAt: string | null;
  lastError: string | null;
};

export function getSyncState(db: Db): SyncState {
  const [s] = all(db, sql`SELECT cursor, last_sync_at, last_error FROM sync_state WHERE id = 1`);
  return {
    cursor: (s?.cursor as string | null) ?? null,
    lastSyncAt: (s?.last_sync_at as string | null) ?? null,
    lastError: (s?.last_error as string | null) ?? null,
  };
}

export function setSyncResult(
  db: Db,
  input: { cursor?: string | null; at?: string; error?: string | null },
) {
  if (input.cursor !== undefined) {
    db.run(sql`UPDATE sync_state SET cursor = ${input.cursor} WHERE id = 1`);
  }
  if (input.at !== undefined) {
    db.run(sql`UPDATE sync_state SET last_sync_at = ${input.at} WHERE id = 1`);
  }
  if (input.error !== undefined) {
    db.run(sql`UPDATE sync_state SET last_error = ${input.error} WHERE id = 1`);
  }
}

/** Una ronda completa: sube la cola entera y después baja lo nuevo. */
export async function syncOnce(
  db: Db,
  transport: SyncTransport,
  myUserId: string,
  options: { now?: () => Date; householdId?: string } = {},
): Promise<{ pushed: number; pulled: number }> {
  const now = options.now ?? (() => new Date());
  let pushed = 0;
  for (;;) {
    const { rows, upTo } = collectOutbox(db);
    if (upTo === 0) break;
    if (rows.length > 0) await transport.push(rows);
    ackOutbox(db, upTo);
    pushed += rows.length;
  }
  const { cursor } = getSyncState(db);
  // Al unirse aún no hay hogar en el móvil: quien llama dice cuál bajar.
  const [household] = all(db, sql`SELECT id FROM households LIMIT 1`);
  const householdId = options.householdId ?? (household?.id as string | undefined);
  if (!householdId) return { pushed, pulled: 0 };
  // Por páginas (0.90.4): se guarda cada una al llegar; el cursor nuevo, solo al acabar (si se
  // corta, la próxima vez se vuelve a bajar desde el anterior: gana el cambio más reciente).
  let pulled = 0;
  let newCursor = cursor;
  let page: unknown = null;
  for (let i = 0; i < MAX_PAGES; i++) {
    const result = await transport.pull(householdId, cursor, page);
    pulled += applyRemote(db, result.rows, myUserId);
    if (result.cursor && (!newCursor || result.cursor > newCursor)) newCursor = result.cursor;
    page = result.next ?? null;
    if (!page) break;
  }
  setSyncResult(db, { cursor: newCursor, at: now().toISOString(), error: null });
  return { pushed, pulled };
}

/** Borra todos los datos locales (para unirse a otro hogar). */
export function resetLocalData(db: Db) {
  db.run(sql`UPDATE sync_state SET applying = 1 WHERE id = 1`);
  try {
    db.transaction((tx) => {
      const t = tx as unknown as Db;
      t.run(sql`DELETE FROM active_timer WHERE id IS NOT NULL`);
      for (const table of [...SYNCED_TABLES].reverse()) {
        t.run(sql.raw(`DELETE FROM ${table.name} WHERE 1 = 1`));
      }
      t.run(sql`DELETE FROM outbox WHERE seq IS NOT NULL`);
      t.run(
        sql`UPDATE sync_state SET cursor = NULL, last_sync_at = NULL, last_error = NULL WHERE id = 1`,
      );
    });
  } finally {
    db.run(sql`UPDATE sync_state SET applying = 0 WHERE id = 1`);
  }
}
