import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';

import { migrate } from '@/db/migrations';
import { schema } from '@/db/schema';
import type { Db } from '@/db/types';

/** Base de datos SQLite en memoria con las mismas migraciones que la app. */
export function createTestDb(): Db {
  const sqlite = new Database(':memory:');
  sqlite.pragma('foreign_keys = ON');
  migrate({
    exec: (s) => sqlite.exec(s),
    getUserVersion: () => sqlite.pragma('user_version', { simple: true }) as number,
    setUserVersion: (v) => sqlite.pragma(`user_version = ${v}`),
    transaction: (fn) => sqlite.transaction(fn)(),
  });
  return drizzle(sqlite, { schema }) as unknown as Db;
}
