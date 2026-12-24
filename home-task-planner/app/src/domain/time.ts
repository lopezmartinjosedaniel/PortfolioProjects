import { dayNumber, parseISODate, type ISODate } from './dates';

/** Hora del día en minutos desde las 00:00 (0–1439). */
export type DayMinutes = number;

const pad = (n: number) => String(n).padStart(2, '0');

/** 545 → «09:05». */
export function formatTime(minutes: DayMinutes): string {
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

export function toDayMinutes(hours: number, minutes: number): DayMinutes {
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    throw new RangeError('Hora no válida');
  }
  return hours * 60 + minutes;
}

/** Fecha y hora local de un día a una hora concreta. */
export function atTime(day: ISODate, minutes: DayMinutes): Date {
  const date = parseISODate(day);
  date.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return date;
}

/** Días de la semana como máscara de bits: lunes = bit 0 … domingo = bit 6. */
export type DaysMask = number;

export const ALL_DAYS: DaysMask = 0b1111111;
export const WEEKDAYS_MASK: DaysMask = 0b0011111;
export const WEEKEND_MASK: DaysMask = 0b1100000;

export const DAY_SHORT = ['L', 'M', 'X', 'J', 'V', 'S', 'D'] as const;
const DAY_NAMES = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;

/** Índice del día de la semana con el lunes como 0. */
export function weekdayIndex(day: ISODate): number {
  // 1970-01-01 fue jueves (3 con el lunes como 0).
  return (((dayNumber(day) + 3) % 7) + 7) % 7;
}

export function maskIncludes(mask: DaysMask, day: ISODate): boolean {
  return (mask & (1 << weekdayIndex(day))) !== 0;
}

export function toggleDay(mask: DaysMask, index: number): DaysMask {
  return mask ^ (1 << index);
}

/** «Todos los días», «Lun–Vie», «Fines de semana» o «Lun, Mié, Vie». */
export function daysLabel(mask: DaysMask): string {
  if (mask === ALL_DAYS) return 'Todos los días';
  if (mask === WEEKDAYS_MASK) return 'Lun–Vie';
  if (mask === WEEKEND_MASK) return 'Fines de semana';
  if (mask === 0) return 'Ningún día';
  return DAY_NAMES.filter((_, i) => mask & (1 << i)).join(', ');
}
