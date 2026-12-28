import type { ISODate } from './dates';

/** Lo mínimo de una tarea para la ficha de Ajustes rápidos (0.73). */
export type TileTask = {
  id: string;
  title: string;
  due: ISODate;
  doneTodayId: string | null;
  waiting: boolean;
};

/** Lo que falta hoy (vencidas y de hoy), sin las hechas ni las que esperan a otra. */
export function pendingToday<T extends TileTask>(views: T[], today: ISODate): T[] {
  return views
    .filter((v) => !v.doneTodayId && !v.waiting && v.due <= today)
    .sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.title.localeCompare(b.title)));
}

/** Texto bajo «Hogarín» en la ficha. */
export function tileText(pending: number): string {
  if (pending === 0) return 'Todo hecho hoy';
  return pending === 1 ? 'Queda 1 hoy' : `Quedan ${pending} hoy`;
}

/** Buscar una tarea por su nombre, sin tildes ni mayúsculas. */
export function matchesTitle(title: string, query: string): boolean {
  const norm = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  const q = norm(query);
  return q.length > 0 && norm(title).includes(q);
}
