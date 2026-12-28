import { eq, isNull } from 'drizzle-orm';

import { getLocal, setLocal } from './personalRepo';
import { refreshEstimate } from './repo';
import { tasks } from './schema';
import type { Db } from './types';

/** Versión de la fórmula de la duración estimada sin mediciones (0.35: tiempo típico por tarea). */
export const ESTIMATES_KEY = 'estimaciones.version';
export const ESTIMATES_VERSION = '2';

/**
 * Recalcula una vez la duración estimada de todas las tareas con la fórmula nueva.
 * Las que tienen mediciones dan lo mismo; las demás pasan del valor por intensidad al típico.
 * Devuelve cuántas cambiaron (0 si ya se hizo en este móvil).
 */
export function recalcEstimatesOnce(db: Db): number {
  if (getLocal(db, ESTIMATES_KEY) === ESTIMATES_VERSION) return 0;
  let changed = 0;
  for (const t of db.select().from(tasks).where(isNull(tasks.deletedAt)).all()) {
    refreshEstimate(db, t.id);
    const after = db.select({ est: tasks.estMinutes }).from(tasks).where(eq(tasks.id, t.id)).get();
    if (after?.est !== t.estMinutes) changed++;
  }
  setLocal(db, ESTIMATES_KEY, ESTIMATES_VERSION);
  return changed;
}
