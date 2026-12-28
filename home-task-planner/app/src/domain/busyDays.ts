import { addDays, toISODate, type ISODate } from './dates';

/**
 * Días llenos (0.97, lienzo de UX 32, DL1–DL3 A): con tu permiso, Hogarín mira cuántas citas
 * tienes cada día en el calendario del móvil (no qué son) para no mover tareas a un día lleno.
 * Nada se guarda ni sale del móvil.
 */

/** Ajuste de este móvil: «Tener en cuenta mis citas» (apagado de entrada, DL2 A). */
export const BUSY_DAYS_KEY = 'calendario.citas';

/** Lleno: 4 citas o 3 horas ocupadas (DL3 A). */
export const FULL_EVENTS = 4;
export const FULL_MINUTES = 180;

export type CalendarEvent = {
  calendarId: string;
  startDate: Date | string;
  endDate: Date | string;
  allDay?: boolean;
};

export type DayLoad = { events: number; minutes: number };

/** Citas y minutos ocupados de cada día de [from, to], sin los calendarios de Hogarín. */
export function dayLoads(
  events: CalendarEvent[],
  from: ISODate,
  to: ISODate,
  skipCalendarIds: string[] = [],
): Map<ISODate, DayLoad> {
  const out = new Map<ISODate, DayLoad>();
  for (let d = from; d <= to; d = addDays(d, 1)) out.set(d, { events: 0, minutes: 0 });
  for (const e of events) {
    if (skipCalendarIds.includes(e.calendarId)) continue;
    const start = new Date(e.startDate);
    const end = new Date(e.endDate);
    if (!(end.getTime() >= start.getTime())) continue;
    // Los de todo el día cuentan como una cita del día en que empiezan, sin minutos.
    if (e.allDay) {
      const day = toISODate(start);
      const load = out.get(day);
      if (load) load.events++;
      continue;
    }
    let day = toISODate(start);
    for (let i = 0; i < 60 && day <= toISODate(end); i++, day = addDays(day, 1)) {
      const load = out.get(day);
      if (!load) continue;
      const [y, m, dd] = day.split('-').map(Number);
      const dayStart = new Date(y, m - 1, dd).getTime();
      const dayEnd = new Date(y, m - 1, dd + 1).getTime();
      const overlap = Math.min(end.getTime(), dayEnd) - Math.max(start.getTime(), dayStart);
      if (overlap <= 0 && !(start.getTime() === end.getTime() && start.getTime() >= dayStart))
        continue;
      load.events++;
      load.minutes += Math.max(0, Math.round(overlap / 60000));
    }
  }
  return out;
}

export const isFull = (l: DayLoad | undefined): boolean =>
  !!l && (l.events >= FULL_EVENTS || l.minutes >= FULL_MINUTES);

/** «5 citas (unas 4 h)». */
export function busyLabel(l: DayLoad): string {
  const n = l.events === 1 ? '1 cita' : `${l.events} citas`;
  const h = Math.round(l.minutes / 60);
  return l.minutes >= 60 ? `${n} (unas ${h} h)` : n;
}
