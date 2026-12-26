/**
 * «Hacer lo urgente» de una habitación (espec. HU3.1): recorre con el temporizador
 * sus tareas vencidas y las de hoy, como una rutina.
 *
 * El temporizador guarda el recorrido en `routineId`; para no confundirlo con una
 * rutina de verdad, el de una habitación lleva el prefijo `habitacion:`.
 */

export const ROOM_RUN_PREFIX = 'habitacion:';

export function roomRunId(roomId: string): string {
  return `${ROOM_RUN_PREFIX}${roomId}`;
}

/** Habitación de un recorrido, o null si es una rutina (o no hay recorrido). */
export function roomOfRun(runId: string | null | undefined): string | null {
  return runId?.startsWith(ROOM_RUN_PREFIX) ? runId.slice(ROOM_RUN_PREFIX.length) : null;
}

export type UrgentCandidate = {
  id: string;
  roomId: string;
  title: string;
  status: 'overdue' | 'today' | 'upcoming';
  urgency: number;
  doneTodayId: string | null;
  estMinutes: number;
};

/** Tareas urgentes sin hacer de la habitación: primero las vencidas, de más a menos urgente. */
export function urgentTasks<T extends UrgentCandidate>(views: T[], roomId: string): T[] {
  const rank = (t: T) => (t.status === 'overdue' ? 0 : 1);
  return views
    .filter((v) => v.roomId === roomId && !v.doneTodayId && v.status !== 'upcoming')
    .sort((a, b) => rank(a) - rank(b) || b.urgency - a.urgency || a.title.localeCompare(b.title));
}

/** Texto del botón: «3 tareas · ~25 min». */
export function urgentSummary(tasks: { estMinutes: number }[]): string {
  const minutes = tasks.reduce((s, t) => s + t.estMinutes, 0);
  const n = tasks.length;
  return `${n} ${n === 1 ? 'tarea' : 'tareas'} · ~${minutes} min`;
}

/** «Lo urgente» de toda la casa (0.57): la habitación que más lo necesita, o undefined. */
export function neediestRoom<R extends { pending: number; overdue: number; progress: number }>(
  rooms: R[],
): R | undefined {
  return [...rooms]
    .filter((r) => r.pending > 0)
    .sort((a, b) => b.overdue - a.overdue || a.progress - b.progress)[0];
}
