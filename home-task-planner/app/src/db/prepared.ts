import type { Db } from './types';

type Params = (string | number | null)[];

/** Una consulta preparada que se reutiliza (0.90.4: guardar lo que baja del servidor, ~20× más rápido). */
export type Prepared = {
  run: (params: Params) => void;
  get: (params: Params) => Record<string, unknown> | null;
};

type ExpoClient = {
  prepareSync: (source: string) => {
    executeSync: (params: Params) => { getFirstSync: () => unknown };
    finalizeSync: () => void;
  };
};
type BetterClient = {
  prepare: (source: string) => {
    run: (...params: Params) => unknown;
    get: (...params: Params) => unknown;
  };
};

/**
 * Consultas preparadas sobre la conexión de la base de datos (expo-sqlite en el móvil,
 * better-sqlite3 en las pruebas), guardadas por texto mientras dure `fn`. null si no hay acceso
 * directo a la conexión: entonces quien llama usa drizzle como siempre.
 */
export function withPrepared<T>(
  db: Db,
  fn: (prepare: ((source: string) => Prepared) | null) => T,
): T {
  const client = (db as unknown as { $client?: unknown }).$client;
  const expo =
    client && typeof (client as ExpoClient).prepareSync === 'function'
      ? (client as ExpoClient)
      : null;
  const better =
    !expo && client && typeof (client as BetterClient).prepare === 'function'
      ? (client as BetterClient)
      : null;
  if (!expo && !better) return fn(null);
  const cache = new Map<string, Prepared>();
  const finalizers: (() => void)[] = [];
  const prepare = (source: string): Prepared => {
    let p = cache.get(source);
    if (p) return p;
    if (expo) {
      const st = expo.prepareSync(source);
      finalizers.push(() => st.finalizeSync());
      p = {
        run: (params) => void st.executeSync(params),
        get: (params) => (st.executeSync(params).getFirstSync() as Record<string, unknown>) ?? null,
      };
    } else {
      const st = better!.prepare(source);
      p = {
        run: (params) => void st.run(...params),
        get: (params) => (st.get(...params) as Record<string, unknown>) ?? null,
      };
    }
    cache.set(source, p);
    return p;
  };
  try {
    return fn(prepare);
  } finally {
    for (const f of finalizers) {
      try {
        f();
      } catch {
        // Ya cerrada: nada que hacer.
      }
    }
  }
}
