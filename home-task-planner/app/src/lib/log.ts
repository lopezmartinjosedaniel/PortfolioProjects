import { desc, lt } from 'drizzle-orm';

import { appLog } from '@/db/schema';
import type { Db } from '@/db/types';
import { redact } from '@/domain/redact';

/**
 * Registro de errores y eventos de este móvil (tabla local `app_log`, no se sincroniza),
 * para detectar fallos y depurar desde el modo de prueba (Ajustes › Versión).
 */
export type LogLevel = 'info' | 'warn' | 'error';
export type LogEntry = typeof appLog.$inferSelect;

/** Se guardan las últimas entradas; las más antiguas se borran solas. */
export const LOG_KEEP = 1000;
const MAX_TEXT = 4000;

let sink: Db | null = null;
let writes = 0;
let writing = false;

function text(value: unknown): string {
  if (value instanceof Error)
    return `${value.name}: ${value.message}${value.stack ? `\n${value.stack}` : ''}`;
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

type Listener = (level: LogLevel, message: string) => void;
const listeners: Listener[] = [];

/** Avisa de cada entrada (0.70: los errores van al análisis de uso si hay permiso). */
export function onLogEntry(fn: Listener) {
  listeners.push(fn);
}

function write(level: LogLevel, source: string, message: string, detail?: unknown) {
  if (level === 'error' && listeners.length > 0) {
    const full = redact(`${message}${detail === undefined ? '' : `\n${text(detail)}`}`);
    for (const fn of listeners) {
      try {
        fn(level, full);
      } catch {
        // Nada.
      }
    }
  }
  // Sin base de datos (tests) o si escribir falla, el registro no hace nada: nunca rompe la app.
  if (!sink || writing) return;
  writing = true;
  try {
    sink
      .insert(appLog)
      .values({
        at: new Date().toISOString(),
        level,
        source,
        // Sin sesiones, invitaciones ni códigos: el registro se puede compartir (0.58).
        message: redact(message).slice(0, MAX_TEXT),
        detail: detail === undefined ? null : redact(text(detail)).slice(0, MAX_TEXT),
      })
      .run();
    if (++writes % 50 === 0) prune(sink);
  } catch {
    // Nada: el registro es lo último que puede fallar.
  } finally {
    writing = false;
  }
}

function prune(db: Db) {
  const keepFrom = db
    .select({ id: appLog.id })
    .from(appLog)
    .orderBy(desc(appLog.id))
    .limit(1)
    .offset(LOG_KEEP - 1)
    .get();
  if (keepFrom) db.delete(appLog).where(lt(appLog.id, keepFrom.id)).run();
}

export const log = {
  info: (source: string, message: string, detail?: unknown) =>
    write('info', source, message, detail),
  warn: (source: string, message: string, detail?: unknown) =>
    write('warn', source, message, detail),
  error: (source: string, message: string, detail?: unknown) =>
    write('error', source, message, detail),
};

type ErrorUtilsLike = {
  getGlobalHandler: () => (error: unknown, isFatal?: boolean) => void;
  setGlobalHandler: (handler: (error: unknown, isFatal?: boolean) => void) => void;
};

/**
 * Empieza a registrar: los `console.warn` y `console.error` de la app y de las librerías,
 * y los errores no capturados (que además siguen su camino normal).
 */
export function installLogging(db: Db) {
  if (sink) return;
  sink = db;
  const original = { warn: console.warn, error: console.error };
  console.warn = (...args: unknown[]) => {
    write('warn', 'console', args.map(text).join(' '));
    original.warn(...args);
  };
  console.error = (...args: unknown[]) => {
    write('error', 'console', args.map(text).join(' '));
    original.error(...args);
  };
  const errorUtils = (globalThis as { ErrorUtils?: ErrorUtilsLike }).ErrorUtils;
  if (errorUtils) {
    const previous = errorUtils.getGlobalHandler();
    errorUtils.setGlobalHandler((error, isFatal) => {
      write('error', isFatal ? 'crash' : 'js', text(error).split('\n')[0], error);
      previous(error, isFatal);
    });
  }
}

/** Para los tests: registra en esta base de datos sin tocar `console`. */
export function setLogSink(db: Db | null) {
  sink = db;
}

export function readLog(db: Db, limit = 500): LogEntry[] {
  return db.select().from(appLog).orderBy(desc(appLog.id)).limit(limit).all();
}

export function clearLog(db: Db) {
  db.delete(appLog).run();
}

/** El registro como texto, para compartirlo (de lo más nuevo a lo más antiguo). */
export function formatLog(entries: LogEntry[], header: string): string {
  const lines = entries.map(
    (e) =>
      `${e.at} ${e.level.toUpperCase().padEnd(5)} [${e.source}] ${e.message}${e.detail ? `\n    ${e.detail.replace(/\n/g, '\n    ')}` : ''}`,
  );
  return [header, '', ...lines].join('\n');
}
