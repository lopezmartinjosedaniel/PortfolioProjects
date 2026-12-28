import type { ISODate } from './dates';

/**
 * Tareas de temporada (0.94, QC1): solo tocan en unos meses («de abril a septiembre»). Se guarda
 * como lista de meses 1–12 separados por comas; null o los 12 = todo el año.
 */
export type Season = number[];

const MONTHS = [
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
export const MONTH_SHORT = MONTHS.map((m) => m.slice(0, 3));

export function parseSeason(value: string | null | undefined): Season | null {
  if (!value) return null;
  const months = [
    ...new Set(
      value
        .split(',')
        .map((x) => Number(x.trim()))
        .filter((n) => Number.isInteger(n) && n >= 1 && n <= 12),
    ),
  ].sort((a, b) => a - b);
  return months.length === 0 || months.length === 12 ? null : months;
}

export function formatSeason(months: Season | null): string | null {
  const clean = parseSeason(months?.join(',') ?? null);
  return clean ? clean.join(',') : null;
}

const monthOf = (day: ISODate) => Number(day.slice(5, 7));

export function inSeason(day: ISODate, months: Season | null): boolean {
  return !months || months.includes(monthOf(day));
}

/** El primer día en temporada desde `day` (el propio día si ya lo está). */
export function nextSeasonStart(day: ISODate, months: Season): ISODate {
  if (inSeason(day, months)) return day;
  let year = Number(day.slice(0, 4));
  let month = monthOf(day);
  for (let i = 0; i < 12; i++) {
    month++;
    if (month > 12) {
      month = 1;
      year++;
    }
    if (months.includes(month)) return `${year}-${String(month).padStart(2, '0')}-01`;
  }
  return day;
}

/**
 * Fecha que vale con la temporada: si toca (o tocaba) fuera de ella, pasa al primer día de la
 * siguiente temporada. Lo vencido de la temporada anterior no se arrastra a la nueva.
 */
export function seasonDue(due: ISODate, today: ISODate, months: Season | null): ISODate {
  if (!months) return due;
  if (due <= today) return inSeason(today, months) ? due : nextSeasonStart(today, months);
  return nextSeasonStart(due, months);
}

/** «de abril a septiembre», «de noviembre a febrero» o «enero, marzo y mayo». */
export function seasonLabel(months: Season | null): string {
  if (!months) return 'todo el año';
  // Tramo seguido (también si cruza el fin de año): busca su inicio.
  const set = new Set(months);
  const starts = months.filter((m) => !set.has(m === 1 ? 12 : m - 1));
  if (starts.length === 1) {
    const start = starts[0];
    let end = start;
    while (set.has(end === 12 ? 1 : end + 1)) end = end === 12 ? 1 : end + 1;
    if (start === end) return `solo en ${MONTHS[start - 1]}`;
    return `de ${MONTHS[start - 1]} a ${MONTHS[end - 1]}`;
  }
  const names = months.map((m) => MONTHS[m - 1]);
  return `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
}

/** «vuelve en abril» para una tarea fuera de temporada. */
export function seasonReturn(today: ISODate, months: Season): string {
  return `vuelve en ${MONTHS[monthOf(nextSeasonStart(today, months)) - 1]}`;
}
