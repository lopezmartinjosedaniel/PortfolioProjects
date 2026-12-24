import { addDays, parseISODate, type ISODate } from './dates';
import { weekdayIndex } from './time';

/** Mes como 'YYYY-MM'. */
export type ISOMonth = string;

export const MONTH_NAMES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

/** Lunes de la semana de `day`. */
export function startOfWeek(day: ISODate): ISODate {
  return addDays(day, -weekdayIndex(day));
}

/** Los 7 días (lunes a domingo) de la semana de `day`. */
export function weekDays(day: ISODate): ISODate[] {
  const monday = startOfWeek(day);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export function monthOf(day: ISODate): ISOMonth {
  return day.slice(0, 7);
}

export function addMonths(month: ISOMonth, n: number): ISOMonth {
  const [y, m] = month.split('-').map(Number);
  const index = y * 12 + (m - 1) + n;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

export function daysInMonth(month: ISOMonth): ISODate[] {
  const first = `${month}-01`;
  const out: ISODate[] = [];
  for (let d = first; monthOf(d) === month; d = addDays(d, 1)) out.push(d);
  return out;
}

/**
 * Cuadrícula del mes en semanas de lunes a domingo. Los huecos de antes del día 1
 * y después del último son null.
 */
export function monthGrid(month: ISOMonth): (ISODate | null)[][] {
  const days = daysInMonth(month);
  const cells: (ISODate | null)[] = [...Array(weekdayIndex(days[0])).fill(null), ...days];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (ISODate | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** «diciembre 2026». */
export function formatMonth(month: ISOMonth): string {
  const [y, m] = month.split('-').map(Number);
  return `${MONTH_NAMES[m - 1]} ${y}`;
}

/** «7–13 dic» o «28 dic – 3 ene». */
export function formatWeek(day: ISODate): string {
  const [first, , , , , , last] = weekDays(day);
  const a = parseISODate(first);
  const b = parseISODate(last);
  const short = (d: Date) => MONTH_NAMES[d.getMonth()].slice(0, 3);
  return a.getMonth() === b.getMonth()
    ? `${a.getDate()}–${b.getDate()} ${short(b)}`
    : `${a.getDate()} ${short(a)} – ${b.getDate()} ${short(b)}`;
}

/** Límites de los 5 tonos de la vista mes (minutos hechos en el día). */
export const SHADE_LIMITS = [15, 30, 60, 120] as const;

/** 0 = nada hecho; 1–5 = de menos a más tiempo dedicado. */
export function shadeLevel(minutes: number): number {
  if (minutes <= 0) return 0;
  const i = SHADE_LIMITS.findIndex((limit) => minutes <= limit);
  return i === -1 ? 5 : i + 1;
}
