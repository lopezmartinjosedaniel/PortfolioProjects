import type { TaskView } from './views';

/** Cómo se ordenan las pendientes de Hoy (ajuste de este móvil). */
export type TodaySort = 'status' | 'room' | 'time' | 'effort';

export const TODAY_SORT_KEY = 'hoy.sort';
export const TODAY_COLLAPSED_KEY = 'hoy.collapsed';

export const TODAY_SORTS: { value: TodaySort; label: string }[] = [
  { value: 'status', label: 'Estado' },
  { value: 'room', label: 'Habitación' },
  { value: 'time', label: 'Tiempo' },
  { value: 'effort', label: 'Esfuerzo' },
];

export function parseTodaySort(value: string | null): TodaySort {
  return TODAY_SORTS.some((s) => s.value === value) ? (value as TodaySort) : 'status';
}

export type TodayGroup = { key: string; title: string; items: TaskView[]; danger?: boolean };

/**
 * Las pendientes de Hoy en grupos según el orden elegido. `overdue` y `today` llegan ya
 * ordenadas por urgencia, que sirve de desempate en todos los órdenes.
 * - Estado: Vencidas y Para hoy (lo de siempre).
 * - Habitación: un grupo por habitación, en el orden de Habitaciones.
 * - Tiempo y Esfuerzo: una sola lista, de lo más corto (o ligero) a lo más largo.
 */
export function groupToday(
  overdue: TaskView[],
  today: TaskView[],
  sort: TodaySort,
  roomOrder: string[] = [],
): TodayGroup[] {
  if (sort === 'status') {
    return [
      { key: 'overdue', title: 'Vencidas', items: overdue, danger: true },
      { key: 'today', title: 'Para hoy', items: today },
    ].filter((g) => g.items.length > 0);
  }
  const all = [...overdue, ...today];
  const rank = new Map(all.map((t, i) => [t.id, i]));
  const byRank = (a: TaskView, b: TaskView) => rank.get(a.id)! - rank.get(b.id)!;
  if (sort === 'room') {
    const pos = (id: string) => {
      const i = roomOrder.indexOf(id);
      return i === -1 ? roomOrder.length : i;
    };
    const rooms = [...new Set(all.map((t) => t.roomId))].sort(
      (a, b) => pos(a) - pos(b) || roomName(all, a).localeCompare(roomName(all, b), 'es'),
    );
    return rooms.map((id) => ({
      key: `room:${id}`,
      title: roomName(all, id),
      items: all.filter((t) => t.roomId === id).sort(byRank),
    }));
  }
  const value = (t: TaskView) => (sort === 'time' ? t.estMinutes : t.intensity);
  const items = [...all].sort((a, b) => value(a) - value(b) || byRank(a, b));
  return all.length ? [{ key: 'pending', title: 'Pendientes', items }] : [];
}

function roomName(tasks: TaskView[], roomId: string) {
  return tasks.find((t) => t.roomId === roomId)?.roomName ?? '';
}

/** Secciones plegadas, guardadas como «clave,clave». */
export function parseCollapsed(value: string | null): Set<string> {
  return new Set((value ?? '').split(',').filter(Boolean));
}

export function toggleCollapsed(value: string | null, key: string): string | null {
  const set = parseCollapsed(value);
  if (set.has(key)) set.delete(key);
  else set.add(key);
  return set.size ? [...set].join(',') : null;
}
