import type { ISODate } from '@/domain/dates';
import {
  DAY_PART_LABEL,
  DAY_PARTS,
  dayPartAt,
  effectiveDayPart,
  type DayPart,
} from '@/domain/dayPart';

import { CATEGORIES } from '@/domain/categories';
import { applyOrder } from '@/domain/manualOrder';

import { splitByAssignee, type TaskView } from './views';

/** Cómo se ordenan las pendientes de Hoy (ajuste de este móvil). */
export type TodaySort =
  | 'status'
  | 'priority'
  | 'dayPart'
  | 'room'
  | 'category'
  | 'time'
  | 'effort'
  | 'longest'
  | 'hardest'
  | 'manual';

export const TODAY_SORT_KEY = 'hoy.sort';
export const TODAY_COLLAPSED_KEY = 'hoy.collapsed';

export const TODAY_SORTS: { value: TodaySort; label: string; short: string; hint: string }[] = [
  { value: 'status', label: 'Estado', short: 'Estado', hint: 'Vencidas y para hoy' },
  // 0.101 (lienzo 38, PR6 B): priorizadas arriba y el resto debajo, por urgencia.
  {
    value: 'priority',
    label: 'Prioridad',
    short: 'Prioridad',
    hint: 'Las priorizadas arriba',
  },
  {
    value: 'dayPart',
    label: 'Momento del día',
    short: 'Momento',
    hint: 'Mañana, tarde y noche',
  },
  { value: 'room', label: 'Habitación', short: 'Habitación', hint: 'Agrupadas por habitación' },
  { value: 'category', label: 'Tipo', short: 'Tipo', hint: 'Agrupadas por tipo de tarea' },
  {
    value: 'time',
    label: 'Más cortas primero',
    short: 'Más cortas',
    hint: 'Por los minutos que suelen llevar',
  },
  {
    value: 'effort',
    label: 'Más ligeras primero',
    short: 'Más ligeras',
    hint: 'Por lo que cansan (intensidad)',
  },
  {
    value: 'longest',
    label: 'Más largas primero',
    short: 'Más largas',
    hint: 'Por los minutos, de más a menos',
  },
  {
    value: 'hardest',
    label: 'Más intensas primero',
    short: 'Más intensas',
    hint: 'Por lo que cansan, de más a menos',
  },
  // 0.92 (QB1): el orden que cada persona pone a mano en este móvil.
  { value: 'manual', label: 'Mi orden', short: 'Mi orden', hint: 'Como tú lo pongas' },
];

/** De quién se ven las pendientes en Hoy (ajuste de este móvil): mías, todas o de alguien. */
export const TODAY_PERSON_KEY = 'hoy.persona';
export type TodayPerson = 'me' | 'all' | { memberId: string };

/** Lee el ajuste; una persona que ya no está en el hogar vuelve a «Para mí». */
export function parseTodayPerson(value: string | null, memberIds: string[]): TodayPerson {
  if (value === 'all') return 'all';
  if (value && memberIds.includes(value)) return { memberId: value };
  return 'me';
}

export function todayPersonValue(person: TodayPerson): string | null {
  return person === 'me' ? null : person === 'all' ? 'all' : person.memberId;
}

/**
 * Filtra por persona: lo suyo (asignado a ella, conjunto o sin nadie, igual que «lo mío»).
 * Sin `meId` (hogar de una persona) no se filtra.
 */
export function filterByPerson(
  list: TaskView[],
  person: TodayPerson,
  meId: string | null,
): TaskView[] {
  if (meId === null || person === 'all') return list;
  return splitByAssignee(list, person === 'me' ? meId : person.memberId).mine;
}

export function parseTodaySort(value: string | null): TodaySort {
  return TODAY_SORTS.some((s) => s.value === value) ? (value as TodaySort) : 'status';
}

export type TodayGroup = { key: string; title: string; items: TaskView[]; danger?: boolean };

/**
 * Las pendientes de Hoy en grupos según el orden elegido. `overdue` y `today` llegan ya
 * ordenadas por urgencia, que sirve de desempate en todos los órdenes.
 * - Estado: Vencidas y Para hoy (lo de siempre).
 * - Prioridad (0.101): «Priorizadas» y «El resto», cada una por urgencia.
 * - Momento del día (0.46): Mañana, Tarde, Noche y «Cuando sea»; el momento en curso lo dice
 *   («Tarde · ahora») y los que ya pasaron, si tienen algo, siguen ahí para no perderlo.
 * - Habitación: un grupo por habitación, en el orden de Habitaciones.
 * - Tipo (0.90): un grupo por tipo de tarea, en el orden de los tipos; «Sin tipo» al final.
 * - Más cortas / más ligeras / más largas / más intensas (0.90): una sola lista por minutos (o
 *   intensidad), de menos a más o al revés; empata la otra.
 */
export function groupToday(
  overdue: TaskView[],
  today: TaskView[],
  sort: TodaySort,
  roomOrder: string[] = [],
  nowMinutes: number | null = null,
  manualOrder: string[] = [],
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
  if (sort === 'priority') {
    return [
      { key: 'prioritized', title: 'Priorizadas', items: all.filter((t) => t.prioritized) },
      { key: 'rest', title: 'El resto', items: all.filter((t) => !t.prioritized) },
    ].filter((g) => g.items.length > 0);
  }
  if (sort === 'dayPart') {
    const current = nowMinutes === null ? null : dayPartAt(nowMinutes);
    const parts: (DayPart | null)[] = [...DAY_PARTS.map((p) => p.value), null];
    return parts
      .map((part) => ({
        key: `part:${part ?? 'any'}`,
        title: part ? `${DAY_PART_LABEL[part]}${part === current ? ' · ahora' : ''}` : 'Cuando sea',
        items: all.filter((t) => effectiveDayPart(t) === part).sort(byRank),
      }))
      .filter((g) => g.items.length > 0);
  }
  if (sort === 'room') {
    // Las de toda la casa (0.48) van en su propio grupo, al final.
    const HOUSE = '*house';
    const keyOf = (t: TaskView) => (t.wholeHouse ? HOUSE : t.roomId);
    const pos = (id: string) => {
      if (id === HOUSE) return roomOrder.length + 1;
      const i = roomOrder.indexOf(id);
      return i === -1 ? roomOrder.length : i;
    };
    const keys = [...new Set(all.map(keyOf))].sort(
      (a, b) => pos(a) - pos(b) || titleOf(a).localeCompare(titleOf(b), 'es'),
    );
    function titleOf(key: string) {
      return all.find((t) => keyOf(t) === key)?.roomName ?? '';
    }
    return keys.map((key) => ({
      key: key === HOUSE ? 'house' : `room:${key}`,
      title: titleOf(key),
      items: all.filter((t) => keyOf(t) === key).sort(byRank),
    }));
  }
  if (sort === 'category') {
    const order = [...CATEGORIES.map((c) => c.id as string), 'none'];
    return order
      .map((id) => ({
        key: `cat:${id}`,
        title:
          id === 'none'
            ? 'Sin tipo'
            : (() => {
                const c = CATEGORIES.find((x) => x.id === id)!;
                return `${c.emoji} ${c.label}`;
              })(),
        items: all.filter((t) => (t.category ?? 'none') === id).sort(byRank),
      }))
      .filter((g) => g.items.length > 0);
  }
  if (sort === 'manual') {
    return all.length
      ? [{ key: 'pending', title: 'Pendientes', items: applyOrder(all, manualOrder) }]
      : [];
  }
  const minutes = (a: TaskView, b: TaskView) => a.estMinutes - b.estMinutes;
  const effort = (a: TaskView, b: TaskView) => a.intensity - b.intensity;
  const items = [...all].sort((a, b) =>
    sort === 'time'
      ? minutes(a, b) || effort(a, b) || byRank(a, b)
      : sort === 'longest'
        ? minutes(b, a) || effort(b, a) || byRank(a, b)
        : sort === 'hardest'
          ? effort(b, a) || minutes(b, a) || byRank(a, b)
          : effort(a, b) || minutes(a, b) || byRank(a, b),
  );
  return all.length ? [{ key: 'pending', title: 'Pendientes', items }] : [];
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

/** Clave plegada de un día dentro de Aplazadas. */
export const postponedDayKey = (day: ISODate) => `pday:${day}`;

/**
 * Pliega o abre un día de Aplazadas y, de paso, olvida los días que ya pasaron, para que la
 * lista guardada no crezca sin fin.
 */
export function toggleDayCollapsed(
  value: string | null,
  day: ISODate,
  today: ISODate,
): string | null {
  const kept = [...parseCollapsed(value)].filter(
    (k) => !k.startsWith('pday:') || k.slice(5) > today,
  );
  return toggleCollapsed(kept.join(',') || null, postponedDayKey(day));
}

/**
 * Aplazadas (0.37.1): las que alguien aplazó a un día posterior y aún no se han hecho, de
 * la que vuelve antes a la que vuelve después. Fuera de Hoy hasta ese día, pero a la vista.
 */
export function postponedTasks(views: TaskView[], today: ISODate): TaskView[] {
  return views
    .filter((v) => !v.doneTodayId && v.postponedUntil !== null && v.postponedUntil > today)
    .sort(
      (a, b) =>
        a.postponedUntil!.localeCompare(b.postponedUntil!) || a.title.localeCompare(b.title, 'es'),
    );
}

/** «Solo las priorizadas» (0.101, lienzo 38, PR5 A): mientras dure la visita a Hoy. */
export function onlyPrioritized(list: TaskView[], on: boolean): TaskView[] {
  return on ? list.filter((t) => t.prioritized) : list;
}
