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

export function addDays(value: ISODate, days: number): ISODate {
  const date = parseISODate(value);
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

/** Días entre dos fechas ISO (positivo si `to` es posterior). */
export function diffDays(from: ISODate, to: ISODate): number {
  const ms = parseISODate(to).getTime() - parseISODate(from).getTime();
  return Math.round(ms / 86_400_000);
}

const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MONTHS = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sept',
  'oct',
  'nov',
  'dic',
];

/** «Lunes, 7 de diciembre». */
export function formatLongDate(value: ISODate): string {
  const date = parseISODate(value);
  const months = [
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
