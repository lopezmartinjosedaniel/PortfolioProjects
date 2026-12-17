/**
 * Reglas de planificación (especificación funcional §4).
 * Funciones puras: sin React, sin base de datos y sin reloj del sistema.
 */

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Días completos transcurridos entre dos fechas (ignora la hora del día). */
export function daysBetween(from: Date, to: Date): number {
  const start = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const end = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((end - start) / MS_PER_DAY);
}

/**
 * Urgencia de una tarea: días desde la última vez / frecuencia.
 * 0 = recién hecha, 1 = toca hoy, > 1 = vencida. Nunca negativa.
 * Sin historial se considera que toca hoy.
 */
export function urgency(lastDone: Date | null, frequencyDays: number, today: Date): number {
  if (frequencyDays <= 0) throw new RangeError('frequencyDays debe ser mayor que 0');
  if (lastDone === null) return 1;
  return Math.max(0, daysBetween(lastDone, today) / frequencyDays);
}

export type UrgencyLevel = 'low' | 'mid' | 'high';

/** Nivel de color de la barra: alto desde 90 %, medio desde 65 %. */
export function urgencyLevel(value: number): UrgencyLevel {
  if (value >= 0.9) return 'high';
  if (value >= 0.65) return 'mid';
  return 'low';
}

/** Días de retraso de una tarea vencida (0 si no está vencida). */
export function daysOverdue(lastDone: Date | null, frequencyDays: number, today: Date): number {
  if (lastDone === null) return 0;
  return Math.max(0, daysBetween(lastDone, today) - frequencyDays);
}

/**
 * Próxima fecha prevista: la fecha fijada en el calendario manda;
 * si no hay, fecha completada + frecuencia.
 */
export function nextDueDate(
  lastDone: Date,
  frequencyDays: number,
  pinned: Date | null = null,
): Date {
  if (pinned) return pinned;
  const next = new Date(lastDone);
  next.setDate(next.getDate() + frequencyDays);
  return next;
}

/** Estado de una habitación (0–1): 1 − media de la urgencia de sus tareas, limitada a 1. */
export function roomCleanliness(urgencies: number[]): number {
  if (urgencies.length === 0) return 1;
  const capped = urgencies.map((u) => Math.min(u, 1));
  const mean = capped.reduce((sum, u) => sum + u, 0) / capped.length;
  return 1 - mean;
}
