/**
 * Tareas en días concretos (HU4.5): en vez de «cada N días», tocan ciertos días de la semana
 * («martes y viernes», «de lunes a viernes»), un día de la semana de cada mes («el primer
 * sábado») o un día del mes («el día 1»).
 *
 * Se guardan como texto en `tasks.recurrence`:
 *   'w:0,3'   días de la semana (0 = lunes … 6 = domingo)
 *   'mw:1:5'  el 1.º, 2.º, 3.º, 4.º o último (-1) <día de la semana> de cada mes
 *   'md:15'   el día 15 de cada mes (si el mes es más corto, su último día)
 */
import { afterVacation, onVacation, type Absence } from './absences';
import { addDays, diffDays, parseISODate, type ISODate } from './dates';
import { weekdayIndex } from './time';

export type Recurrence =
  | { kind: 'weekdays'; days: number[] }
  | { kind: 'monthWeekday'; nth: 1 | 2 | 3 | 4 | -1; weekday: number }
  | { kind: 'monthDay'; day: number };

const isWeekday = (n: number) => Number.isInteger(n) && n >= 0 && n <= 6;

/** Lee el texto guardado; null si está vacío o no se entiende (se trata como «cada N días»). */
export function parseRecurrence(text: string | null | undefined): Recurrence | null {
  if (!text) return null;
  const [kind, a, b] = text.split(':');
  if (kind === 'w' && a) {
    const days = [...new Set(a.split(',').map(Number))].filter(isWeekday).sort((x, y) => x - y);
    return days.length > 0 ? { kind: 'weekdays', days } : null;
  }
  if (kind === 'mw') {
    const nth = Number(a);
    const weekday = Number(b);
    if (![1, 2, 3, 4, -1].includes(nth) || !isWeekday(weekday)) return null;
    return { kind: 'monthWeekday', nth: nth as 1 | 2 | 3 | 4 | -1, weekday };
  }
  if (kind === 'md') {
    const day = Number(a);
    return Number.isInteger(day) && day >= 1 && day <= 31 ? { kind: 'monthDay', day } : null;
  }
  return null;
}

export function formatRecurrence(r: Recurrence): string {
  if (r.kind === 'weekdays') return `w:${[...r.days].sort((x, y) => x - y).join(',')}`;
  if (r.kind === 'monthWeekday') return `mw:${r.nth}:${r.weekday}`;
  return `md:${r.day}`;
}

function daysInMonth(day: ISODate): number {
  const d = parseISODate(day);
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}

/** ¿Toca `day`? */
export function matches(r: Recurrence, day: ISODate): boolean {
  const dom = parseISODate(day).getDate();
  if (r.kind === 'weekdays') return r.days.includes(weekdayIndex(day));
  if (r.kind === 'monthDay') return dom === Math.min(r.day, daysInMonth(day));
  if (weekdayIndex(day) !== r.weekday) return false;
  if (r.nth === -1) return dom + 7 > daysInMonth(day);
  return Math.ceil(dom / 7) === r.nth;
}

/** El primer día que toca a partir de `day` (incluido). */
export function nextOnOrAfter(r: Recurrence, day: ISODate): ISODate {
  let d = day;
  // Como mucho, un mes y pico (el 5.º día de la semana no existe: no se usa).
  for (let i = 0; i < 400; i++) {
    if (matches(r, d)) return d;
    d = addDays(d, 1);
  }
  return day;
}

/** El último día que tocó hasta `day` (incluido), o null si no hay en los 400 días anteriores. */
export function previousOnOrBefore(r: Recurrence, day: ISODate): ISODate | null {
  let d = day;
  for (let i = 0; i < 400; i++) {
    if (matches(r, d)) return d;
    d = addDays(d, -1);
  }
  return null;
}

/**
 * Siguiente vez que toca después de hacerla el día `doneOn`.
 * Hecha un día que no toca, cuenta para la vez más cercana: si la siguiente está más cerca
 * (y a 2 días como mucho) se adelantó, y la próxima es la de después; si no, se hizo tarde.
 * Así, «martes y viernes» hecha el lunes vuelve el viernes; hecha el miércoles, el viernes.
 */
export function nextAfterDone(r: Recurrence, doneOn: ISODate): ISODate {
  const next = nextOnOrAfter(r, addDays(doneOn, 1));
  if (matches(r, doneOn)) return next;
  const previous = previousOnOrBefore(r, doneOn);
  const ahead = diffDays(doneOn, next);
  const behind = previous ? diffDays(previous, doneOn) : Infinity;
  return ahead < behind && ahead <= 2 ? nextOnOrAfter(r, addDays(next, 1)) : next;
}

/**
 * Fecha en la que toca, con la misma prioridad que `dueDate`: fijada → aplazada → patrón.
 * Nunca hecha: el primer día que toque desde que se creó. Un día de vacaciones del hogar se
 * salta: toca el primero que corresponda al volver.
 */
export function recurrenceDue(
  r: Recurrence,
  task: { lastDone: ISODate | null; pinnedDate: ISODate | null; postponedUntil: ISODate | null },
  createdOn: ISODate,
  absences: Absence[] = [],
): ISODate {
  if (task.pinnedDate) return task.pinnedDate;
  let natural = task.lastDone ? nextAfterDone(r, task.lastDone) : nextOnOrAfter(r, createdOn);
  for (let i = 0; i < 20 && onVacation(absences, natural); i++) {
    natural = nextOnOrAfter(r, afterVacation(absences, natural));
  }
  if (task.postponedUntil && task.postponedUntil > natural) return task.postponedUntil;
  return natural;
}

/** Días aproximados entre dos veces (para la urgencia, la carga y el reparto). */
export function approxFrequency(r: Recurrence): number {
  if (r.kind === 'weekdays') return Math.max(1, Math.round(7 / r.days.length));
  return 30;
}

const DAY_NAMES = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const PLURAL = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados', 'domingos'];
const NTH: Record<string, string> = {
  '1': 'primer',
  '2': 'segundo',
  '3': 'tercer',
  '4': 'cuarto',
  '-1': 'último',
};

const joinY = (items: string[]) =>
  items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} y ${items.at(-1)}`;

/** «Los martes y viernes», «De lunes a viernes», «El primer sábado de cada mes»… */
export function recurrenceLabel(r: Recurrence): string {
  if (r.kind === 'monthDay') return `El día ${r.day} de cada mes`;
  if (r.kind === 'monthWeekday')
    return `El ${NTH[String(r.nth)]} ${DAY_NAMES[r.weekday]} de cada mes`;
  const key = r.days.join(',');
  if (key === '0,1,2,3,4,5,6') return 'Todos los días';
  if (key === '0,1,2,3,4') return 'De lunes a viernes';
  if (key === '5,6') return 'Los fines de semana';
  return `Los ${joinY(r.days.map((d) => PLURAL[d]))}`;
}
