import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';

import type { schema } from './schema';

/** Base de datos Drizzle síncrona: expo-sqlite en la app, better-sqlite3 en los tests. */
export type Db = BaseSQLiteDatabase<'sync', any, typeof schema>;
