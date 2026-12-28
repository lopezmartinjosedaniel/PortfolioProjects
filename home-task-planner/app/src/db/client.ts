import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync } from 'expo-sqlite';

import { recalcEstimatesOnce } from './estimates';
import { migrate } from './migrations';
import { schema } from './schema';
import type { Db } from './types';

const sqlite = openDatabaseSync('hogarin.db', { enableChangeListener: true });
sqlite.execSync('PRAGMA foreign_keys = ON');

migrate({
  exec: (statement) => sqlite.execSync(statement),
  getUserVersion: () =>
    sqlite.getFirstSync<{ user_version: number }>('PRAGMA user_version')?.user_version ?? 0,
  setUserVersion: (version) => sqlite.execSync(`PRAGMA user_version = ${version}`),
  transaction: (fn) => sqlite.withTransactionSync(fn),
});

const expoDb = drizzle(sqlite, { schema });

/** Base de datos de la app (tipo común con los tests). */
export const db = expoDb as unknown as Db;

// 0.35: duración estimada con el tiempo típico de cada tarea (una vez por móvil).
try {
  recalcEstimatesOnce(db);
} catch (e) {
  console.warn('[estimación] no se pudo recalcular', e);
}
