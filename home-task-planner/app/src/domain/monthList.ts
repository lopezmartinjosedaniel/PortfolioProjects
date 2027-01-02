import { addDays, type ISODate } from './dates';

/**
 * «Todo el mes» del Calendario (0.116, lienzo de UX 56, CM1 B): los días del mes con tareas,
 * cada uno plegable. Por defecto se abren los 7 próximos (hoy incluido) y se pliegan los demás;
 * lo que la persona toca se guarda como excepción a esa regla, con el resto de apartados plegados
 * del Calendario.
 */

const PREFIX = 'mday:';

/** Clave guardada de un día que la persona ha cambiado respecto a lo de por defecto. */
export const monthDayKey = (day: ISODate) => `${PREFIX}${day}`;

/** Abierto por defecto: de hoy a dentro de 6 días. */
export function monthDayOpenByDefault(day: ISODate, today: ISODate): boolean {
  return day >= today && day < addDays(today, 7);
}

export function monthDayOpen(day: ISODate, today: ISODate, saved: ReadonlySet<string>): boolean {
  return monthDayOpenByDefault(day, today) !== saved.has(monthDayKey(day));
}

/** Días que se olvidan al guardar: los de hace más de dos meses, para que la lista no crezca. */
const FORGET_DAYS = 62;

function save(keys: Set<string>, today: ISODate): string | null {
  const limit = addDays(today, -FORGET_DAYS);
  const kept = [...keys].filter((k) => !k.startsWith(PREFIX) || k.slice(PREFIX.length) >= limit);
  return kept.length ? kept.join(',') : null;
}

function parse(value: string | null): Set<string> {
  return new Set((value ?? '').split(',').filter(Boolean));
}

/** Pliega o abre un día. */
export function toggleMonthDay(value: string | null, day: ISODate, today: ISODate): string | null {
  const keys = parse(value);
  const key = monthDayKey(day);
  if (keys.has(key)) keys.delete(key);
  else keys.add(key);
  return save(keys, today);
}

/** Abre un día si estaba plegado (al tocarlo en la cuadrícula); si ya lo estaba, no cambia nada. */
export function openMonthDay(value: string | null, day: ISODate, today: ISODate): string | null {
  return monthDayOpen(day, today, parse(value)) ? value : toggleMonthDay(value, day, today);
}
