import { eq, inArray } from 'drizzle-orm';

import type { TaskCategory } from '@/domain/categories';
import type { ISODate } from '@/domain/dates';

import { deleteTask, setTaskCategory, updateTask } from './repo';
import { tasks } from './schema';
import { setTaskMode, type TaskMode } from './sharing';
import { restoreTask } from './trash';
import type { Db } from './types';

/**
 * Cambiar varias tareas a la vez (0.92, QB3). Cada cambio usa la misma función que el formulario
 * de una tarea, así que respeta sus reglas. Devuelve cuántas cambiaron y cuántas no admitían el
 * cambio (p. ej. la frecuencia de una encadenada, de días concretos o puntual).
 */
export type BulkResult = { changed: number; skipped: number };

function rows(db: Db, ids: string[]) {
  if (ids.length === 0) return [];
  return db
    .select()
    .from(tasks)
    .where(inArray(tasks.id, ids))
    .all()
    .filter((t) => !t.deletedAt);
}

export function bulkFrequency(db: Db, ids: string[], days: number, now: Date): BulkResult {
  if (!Number.isInteger(days) || days < 1) throw new RangeError('La frecuencia mínima es 1 día');
  let changed = 0;
  let skipped = 0;
  for (const t of rows(db, ids)) {
    if (t.oneOff || t.afterTaskId || t.recurrence) {
      skipped++;
      continue;
    }
    updateTask(db, t.id, { frequencyDays: days }, now);
    changed++;
  }
  return { changed, skipped };
}

export function bulkMode(
  db: Db,
  ids: string[],
  mode: TaskMode,
  fixedMemberId: string | null,
  today: ISODate,
  now: Date,
): BulkResult {
  const list = rows(db, ids);
  for (const t of list) setTaskMode(db, t.id, mode, fixedMemberId, today, now);
  return { changed: list.length, skipped: 0 };
}

export function bulkCategory(
  db: Db,
  ids: string[],
  category: TaskCategory | null,
  now: Date,
): BulkResult {
  const list = rows(db, ids);
  for (const t of list) setTaskCategory(db, t.id, category, now);
  return { changed: list.length, skipped: 0 };
}

export function bulkRoom(db: Db, ids: string[], roomId: string, now: Date): BulkResult {
  let changed = 0;
  let skipped = 0;
  for (const t of rows(db, ids)) {
    // Las de toda la casa no son de una habitación.
    if (t.wholeHouse) {
      skipped++;
      continue;
    }
    if (t.roomId !== roomId) updateTask(db, t.id, { roomId }, now);
    changed++;
  }
  return { changed, skipped };
}

/** Elimina varias; devuelve cómo deshacerlo (las recupera, con sus encadenadas). */
export function bulkDelete(db: Db, ids: string[], now: Date): () => void {
  const undo = rows(db, ids).map((t) => ({ id: t.id, ...deleteTask(db, t.id, now) }));
  return () => {
    const at = new Date();
    for (const u of [...undo].reverse()) restoreTask(db, u.id, at, u.chained);
  };
}

/** Si la tarea existe y no está eliminada (para limpiar la selección). */
export function stillThere(db: Db, id: string): boolean {
  const t = db.select({ d: tasks.deletedAt }).from(tasks).where(eq(tasks.id, id)).get();
  return !!t && !t.d;
}
