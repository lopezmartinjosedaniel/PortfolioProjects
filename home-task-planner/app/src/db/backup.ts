import { sql } from 'drizzle-orm';

import { enqueueAll, resetLocalData } from '@/sync/engine';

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
