import { db } from '@/db/client';
import { getLocal, setLocal } from '@/db/personalRepo';
import type { ISODate } from '@/domain/dates';
import {
  HOLIDAYS_KEY,
  HOLIDAY_CALENDAR_KEY,
  HOLIDAY_SOURCE_KEY,
  parseHolidayCache,
  parseHolidaySource,
  type HolidayCache,
} from '@/domain/festive';
import {
  holidayCalendars,
  needsRefresh,
  toHolidays,
  type RawEvent,
} from '@/domain/holidayCalendar';

export type HolidayCalendarOption = { id: string; title: string };

/**
 * Festivos del calendario del móvil (0.101, SB5.1 A). Solo con permiso de calendario y la fuente
 * «calendario» elegida; se leen los próximos 13 meses y se guardan las fechas y nombres en este
 * móvil (nada sale de él). Sin permiso o sin calendario de festivos, la tabla del país.
 */
export async function holidayCalendarOptions(): Promise<HolidayCalendarOption[] | null> {
  try {
    const Calendar = await import('expo-calendar/legacy');
    if (!(await Calendar.getCalendarPermissionsAsync()).granted) return null;
    const all = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
    return holidayCalendars(all).map((c) => ({ id: c.id, title: c.title }));
  } catch {
    return null;
  }
}

export async function refreshHolidays(today: ISODate, force = false): Promise<HolidayCache | null> {
  if (parseHolidaySource(getLocal(db, HOLIDAY_SOURCE_KEY)) !== 'calendar') return null;
  try {
    const options = await holidayCalendarOptions();
    if (!options || options.length === 0) return null;
    const saved = getLocal(db, HOLIDAY_CALENDAR_KEY);
    const calendarId = options.find((o) => o.id === saved)?.id ?? options[0].id;
    const cache = parseHolidayCache(getLocal(db, HOLIDAYS_KEY));
    if (!force && !needsRefresh(cache, calendarId, today)) return cache;
    const Calendar = await import('expo-calendar/legacy');
    const [y, m, d] = today.split('-').map(Number);
    const events = await Calendar.getEventsAsync(
      [calendarId],
      new Date(y, m - 1, d - 1),
      new Date(y + 1, m, d),
    );
    const next: HolidayCache = {
      calendarId,
      fetchedOn: today,
      items: toHolidays(events as RawEvent[]),
    };
    setLocal(db, HOLIDAYS_KEY, JSON.stringify(next));
    return next;
  } catch {
    return null;
  }
}
