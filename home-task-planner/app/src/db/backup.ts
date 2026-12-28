import { sql } from 'drizzle-orm';

import { enqueueAll, resetLocalData } from '@/sync/engine';
import { hasSaneDates } from '@/sync/sanity';

import { SYNCED_TABLES } from './migrations';
import { getMe } from './repo';
import type { Db } from './types';

/** Contenido de una copia: todas las filas sincronizadas (también las borradas). */
export type Snapshot = {
  app: 'hogarin';
  v: 1;
  createdAt: string;
  /** Quién soy en este hogar: al restaurar, vuelvo a ser esa persona. */
  meMemberId: string | null;
  tables: Record<string, Record<string, unknown>[]>;
};

type Raw = Record<string, unknown>;

export function exportSnapshot(db: Db, now: Date): Snapshot {
  const tables: Snapshot['tables'] = {};
  for (const t of SYNCED_TABLES) {
    tables[t.name] = (db.all(sql.raw(`SELECT * FROM ${t.name}`)) as Raw[]).map((row) => {
      const { is_me: _isMe, ...rest } = row;
      return rest;
    });
  }
  return {
    app: 'hogarin',
    v: 1,
    createdAt: now.toISOString(),
    meMemberId: getMe(db)?.id ?? null,
    tables,
  };
}

export function parseSnapshot(json: string): Snapshot {
  const s = JSON.parse(json) as Snapshot;
  if (s?.app !== 'hogarin' || s.v !== 1 || typeof s.tables !== 'object') {
    throw new Error('La copia no tiene el formato esperado');
  }
  if (!s.tables.households?.length) throw new Error('La copia no tiene ningún hogar');
  return s;
}

/** El hogar de la copia ya estaba en el servidor (alguna persona tenía usuario). */
export function snapshotWasSynced(s: Snapshot): boolean {
  return (s.tables.members ?? []).some((m) => m.user_id != null);
}

/**
 * Sustituye los datos de este móvil por los de la copia (espec. HU1.4) y los pone
 * en la cola para subirlos: en el servidor gana el cambio más reciente.
 */
export function importSnapshot(db: Db, snapshot: Snapshot) {
  resetLocalData(db);
  db.run(sql`UPDATE sync_state SET applying = 1 WHERE id = 1`);
  try {
    db.transaction((tx) => {
      const t = tx as unknown as Db;
      for (const table of SYNCED_TABLES) {
        const local = new Set(
          (t.all(sql.raw(`PRAGMA table_info(${table.name})`)) as Raw[]).map((c) => String(c.name)),
        );
        for (const incoming of snapshot.tables[table.name] ?? []) {
          const row: Raw = {};
          for (const [k, v] of Object.entries(incoming)) if (local.has(k)) row[k] = v;
          if (table.name === 'members') row.is_me = row.id === snapshot.meMemberId ? 1 : 0;
          // Seguridad 0.90.3: una fecha mal formada podía colgar la app.
          if (!hasSaneDates(table.name, row)) continue;
          const cols = Object.keys(row);
          t.run(
            sql`INSERT INTO ${sql.identifier(table.name)} (${sql.join(
              cols.map((c) => sql.identifier(c)),
              sql`, `,
            )}) VALUES (${sql.join(
              cols.map((c) => sql`${row[c] as string | number | null}`),
              sql`, `,
            )})`,
          );
        }
      }
    });
  } finally {
    db.run(sql`UPDATE sync_state SET applying = 0 WHERE id = 1`);
  }
  enqueueAll(db);
}

/**
 * Añade lo de una copia que no está en este móvil (D3): al volver a un hogar que sigue en el
 * servidor con una invitación, lo que solo tenía la copia no se pierde. Lo que ya existe se deja
 * como está (el servidor tiene lo último); las personas y el hogar son los del servidor. Lo
 * añadido se pone en la cola para subirlo. Devuelve cuántas filas se han añadido.
 */
export function mergeSnapshot(db: Db, snapshot: Snapshot, householdId: string): number {
  let added = 0;
  const newCompletions = new Set<string>();
  db.transaction((tx) => {
    const t = tx as unknown as Db;
    for (const table of SYNCED_TABLES) {
      if (table.name === 'households' || table.name === 'members') continue;
      const local = new Set(
        (t.all(sql.raw(`PRAGMA table_info(${table.name})`)) as Raw[]).map((c) => String(c.name)),
      );
      for (const incoming of snapshot.tables[table.name] ?? []) {
        if (table.name === 'completion_members') {
          // Solo en registros nuevos: en uno del servidor cambiaría quién lo hizo.
          if (!newCompletions.has(String(incoming.completion_id))) continue;
        } else if (incoming.household_id !== householdId || incoming.deleted_at != null) {
          continue;
        }
        const row: Raw = {};
        for (const [k, v] of Object.entries(incoming)) if (local.has(k)) row[k] = v;
        // Lo añadido es un cambio de este móvil: se sube y el servidor le pone su marca.
        if (local.has('server_updated_at')) row.server_updated_at = null;
        const cols = Object.keys(row);
        try {
          const before = changes(t);
          t.run(
            sql`INSERT OR IGNORE INTO ${sql.identifier(table.name)} (${sql.join(
              cols.map((c) => sql.identifier(c)),
              sql`, `,
            )}) VALUES (${sql.join(
              cols.map((c) => sql`${row[c] as string | number | null}`),
              sql`, `,
            )})`,
          );
          if (changes(t) > before) {
            added++;
            if (table.name === 'completions') newCompletions.add(String(row.id));
          }
        } catch {
          // Apunta a algo que ya no existe (una persona que no está, una tarea borrada): se omite.
        }
      }
    }
  });
  return added;
}

function changes(db: Db): number {
  const rows = db.all(sql`SELECT total_changes() AS n`) as { n: number }[];
  return rows[0]?.n ?? 0;
}
