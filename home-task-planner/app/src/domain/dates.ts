import { dateNames } from './dateNames';

/** Fechas de calendario en hora local, guardadas como texto 'YYYY-MM-DD'. */
export type ISODate = string;

const pad = (n: number) => String(n).padStart(2, '0');

export function toISODate(date: Date): ISODate {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseISODate(value: ISODate): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

// Las pantallas y el widget hacen decenas de miles de cuentas con fechas (D8): se pasa por un
// número de día (días desde 1970-01-01, en UTC para no depender del horario de verano) y se
// guardan los ya calculados. El resultado es el mismo que con Date en hora local.
const CACHE_MAX = 20_000;
const dayNumbers = new Map<ISODate, number>();
const dayStrings = new Map<number, ISODate>();

/** Días desde 1970-01-01 de una fecha ISO. */
export function dayNumber(value: ISODate): number {
  let n = dayNumbers.get(value);
  if (n === undefined) {
    const [y, m, d] = value.split('-').map(Number);
    // new Date(y, …) trata 0–99 como 1900–1999; Date.UTC hace lo mismo.
    n = Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
    if (dayNumbers.size >= CACHE_MAX) dayNumbers.clear();
    dayNumbers.set(value, n);
  }
  return n;
}

/** Fecha ISO de un número de día. */
export function fromDayNumber(n: number): ISODate {
  let s = dayStrings.get(n);
  if (s === undefined) {
    const date = new Date(n * 86_400_000);
    s = `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
    if (dayStrings.size >= CACHE_MAX) dayStrings.clear();
    dayStrings.set(n, s);
  }
  return s;
}

export function addDays(value: ISODate, days: number): ISODate {
  return fromDayNumber(dayNumber(value) + days);
}

/** Días entre dos fechas ISO (positivo si `to` es posterior). */
export function diffDays(from: ISODate, to: ISODate): number {
  return dayNumber(to) - dayNumber(from);
}

const WEEKDAYS = dateNames().weekdays;
const MONTHS = dateNames().monthsShort;

/** «Lunes, 7 de diciembre». */
export function formatLongDate(value: ISODate): string {
  const date = parseISODate(value);
  const months = dateNames().months;
  const weekday = WEEKDAYS[date.getDay()];
  return `${weekday[0].toUpperCase()}${weekday.slice(1)}, ${date.getDate()} de ${months[date.getMonth()]}`;
}

/** «mañana», «el jueves», «el 14 dic». */
export function formatRelativeDay(value: ISODate, today: ISODate): string {
  const diff = diffDays(today, value);
  if (diff === 0) return 'hoy';
  if (diff === 1) return 'mañana';
  if (diff === -1) return 'ayer';
  const date = parseISODate(value);
  if (diff > 1 && diff < 7) return `el ${WEEKDAYS[date.getDay()]}`;
  return `el ${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

/** «mar 12»: día de la semana corto y número (0.97, para listas de fechas). */
export function formatShortDay(value: ISODate): string {
  const d = parseISODate(value);
  return `${dateNames().weekdaysShort[d.getDay()]} ${d.getDate()}`;
}

/** «3 de marzo de 2028» (0.98, garantías). */
export function formatDateWithYear(value: ISODate): string {
  const d = parseISODate(value);
  return `${d.getDate()} de ${dateNames().months[d.getMonth()]} de ${d.getFullYear()}`;
}
