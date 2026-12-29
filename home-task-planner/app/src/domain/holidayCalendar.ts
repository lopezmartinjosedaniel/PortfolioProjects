import { addDays, type ISODate } from './dates';
import type { Holiday, HolidayCache } from './festive';

/**
 * Calendario de festivos del móvil (0.101, SB5.1 A): Google Calendar y otros añaden calendarios de
 * solo lectura con los festivos del país («Festivos en España», «Holidays in United States»).
 */
const HOLIDAY_TITLE =
  /(festiv|feriad|holiday|vacances|feiertag|festivit|jours f[eé]ri|giorni festivi)/i;

export type CalendarInfo = { id: string; title: string; allowsModifications?: boolean };

/** Los calendarios que parecen de festivos (de solo lectura y con ese nombre). */
export function holidayCalendars<T extends CalendarInfo>(all: T[]): T[] {
  return all.filter((c) => !c.allowsModifications && HOLIDAY_TITLE.test(c.title ?? ''));
}

export type RawEvent = { title?: string | null; startDate: string | Date; allDay?: boolean };

/** Fecha de un evento de día completo (Android los guarda a las 00:00 UTC). */
function dayOf(e: RawEvent): ISODate {
  const d = typeof e.startDate === 'string' ? new Date(e.startDate) : e.startDate;
  return d.toISOString().slice(0, 10);
}

/** Festivos (días completos) de los eventos leídos, sin repetir días, ordenados. */
export function toHolidays(events: RawEvent[]): Holiday[] {
  const byDay = new Map<ISODate, string>();
  for (const e of events) {
    if (e.allDay === false || !e.title) continue;
    const day = dayOf(e);
    if (!byDay.has(day)) byDay.set(day, e.title.trim().slice(0, 80));
  }
  return [...byDay].sort(([a], [b]) => a.localeCompare(b)).map(([date, name]) => ({ date, name }));
}

/** ¿Hay que volver a leer? Cada semana, o si cambió el calendario elegido. */
export function needsRefresh(
  cache: HolidayCache | null,
  calendarId: string,
  today: ISODate,
): boolean {
  return !cache || cache.calendarId !== calendarId || addDays(cache.fetchedOn, 7) <= today;
}
