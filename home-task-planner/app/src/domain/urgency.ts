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

export type UrgencyLevel = 'low' | 'mid' | 'high' | 'overdue';

/**
 * Tramos de la barra (0.49): verde hasta la mitad del intervalo, ámbar desde el 50 %, naranja
 * desde el 80 % (toca pronto o hoy) y rojo si está vencida (pasado el 100 %, o `overdue`).
 */
export const URGENCY_STEPS = { mid: 0.5, high: 0.8 } as const;

export function urgencyLevel(value: number, overdue = false): UrgencyLevel {
  if (overdue || value > 1 + 1e-9) return 'overdue';
  if (value >= URGENCY_STEPS.high) return 'high';
  if (value >= URGENCY_STEPS.mid) return 'mid';
  return 'low';
}

/** Explicación de la barra (tutorial, «Pregúntale a Hogarín» y la pista de Hoy). */
export const URGENCY_LEGEND: { level: UrgencyLevel; label: string }[] = [
  { level: 'low', label: 'Verde: va sobrada (menos de la mitad del tiempo)' },
  { level: 'mid', label: 'Ámbar: ha pasado la mitad' },
  { level: 'high', label: 'Naranja: toca pronto o hoy' },
  { level: 'overdue', label: 'Rojo: vencida' },
];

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
