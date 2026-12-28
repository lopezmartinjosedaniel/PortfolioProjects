import { formatRelativeDay, type ISODate } from './dates';

/** Lo que la fila de una habitación necesita saber (subconjunto de RoomView). */
export type RoomLineInput = {
  taskCount: number;
  pending: number;
  overdue: number;
  next: { title: string; due: ISODate } | null;
};

export type RoomTone = 'overdue' | 'pending' | 'calm';

/**
 * Línea de estado de una habitación en la lista compacta (0.60, como Tody): lo vencido o lo de
 * hoy y la tarea siguiente, en una sola línea.
 */
export function roomLine(r: RoomLineInput, today: ISODate): { text: string; tone: RoomTone } {
  if (r.taskCount === 0) return { text: 'Sin tareas', tone: 'calm' };
  const when = r.next ? formatRelativeDay(r.next.due < today ? today : r.next.due, today) : '';
  if (r.overdue > 0) {
    const n = r.overdue === 1 ? '1 vencida' : `${r.overdue} vencidas`;
    return { text: r.next ? `${n} · ${r.next.title}, ${when}` : n, tone: 'overdue' };
  }
  if (r.pending > 0) {
    const n = `${r.pending} para hoy`;
    return { text: r.next ? `${n} · ${r.next.title}` : n, tone: 'pending' };
  }
  return { text: r.next ? `Al día · ${r.next.title}, ${when}` : 'Al día', tone: 'calm' };
}

/** Resumen de «Toda la casa» en una línea. */
export function houseLine(p: { done: number; due: number; worst: string[] }): string {
  if (p.due === 0) return 'Nada vencido ni para hoy';
  const head = `${p.done} de ${p.due} hoy`;
  if (p.worst.length > 0) return `${head} · ${p.worst.join(' y ')}, lo primero`;
  return p.done >= p.due ? `${head} · todo hecho` : `${head} · vais bien`;
}
