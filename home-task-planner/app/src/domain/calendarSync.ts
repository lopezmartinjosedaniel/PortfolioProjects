/**
 * Tareas en el calendario del móvil (0.81, lienzo de UX 20, CA1–CA6): qué eventos debería haber
 * en el calendario y qué cambiar respecto a lo que Hogarín ya puso. Sin base de datos ni Expo.
 */
import { addDays, type ISODate } from './dates';
import type { Occurrence } from './forecast';

export const CALENDAR_ENABLED_KEY = 'calendario.activo';
export const CALENDAR_ID_KEY = 'calendario.id';
export const CALENDAR_MAP_KEY = 'calendario.eventos';
/** Resultado de la última sincronización (0.85.1). */
export const CALENDAR_STATUS_KEY = 'calendario.estado';

export type CalendarStatus =
  { ok: true; count: number; at: string } | { ok: false; error: string; at: string };

export function parseCalendarStatus(raw: string | null): CalendarStatus | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as CalendarStatus;
    return v && typeof v.ok === 'boolean' && typeof v.at === 'string' ? v : null;
  } catch {
    return null;
  }
}
/** Cuántos días por delante (CA4). */
export const CALENDAR_DAYS = 14;
export const CALENDAR_NAME = 'Hogarín';
export const CALENDAR_COLOR = '#2B7857';

export type CalendarTaskInfo = {
  title: string;
  roomName: string;
  /** Hora de aviso propia, si la tiene (minutos desde medianoche). */
  timeMinutes: number | null;
  /** La siguiente de la cadena, si la hay. */
  nextTitle?: string | null;
};

export type PlannedEvent = {
  key: string;
  taskId: string;
  title: string;
  notes: string;
  date: ISODate;
  /** null: de todo el día (CA4). */
  startMinutes: number | null;
  minutes: number;
};

/** El periodo que se lleva al calendario: de hoy a 13 días después. */
export function calendarWindow(today: ISODate): [ISODate, ISODate] {
  return [today, addDays(today, CALENDAR_DAYS - 1)];
}

/**
 * Los eventos de las próximas fechas (CA3): las mías y las conjuntas; en un hogar de una sola
 * persona, todas. Con hora (propia o fijada en el calendario) van en su hueco; sin hora, todo
 * el día. Las vencidas salen hoy.
 */
export function planCalendarEvents(input: {
  occurrences: Occurrence[];
  info: Map<string, CalendarTaskInfo>;
  meId: string;
  shared: boolean;
  today: ISODate;
}): PlannedEvent[] {
  const { occurrences, info, meId, shared, today } = input;
  const out: PlannedEvent[] = [];
  for (const o of occurrences) {
    const t = info.get(o.taskId);
    if (!t) continue;
    const mine =
      !shared || o.who.kind === 'joint' || (o.who.kind === 'member' && o.who.memberId === meId);
    if (!mine) continue;
    const date = o.overdue || o.date < today ? today : o.date;
    const startMinutes = o.timeMinutes ?? t.timeMinutes;
    const lines = [
      `${t.roomName} · ${o.estMinutes} min${o.who.kind === 'joint' ? ' · entre todos' : ''}`,
      t.nextTitle ? `Después va «${t.nextTitle}».` : null,
      `Abrir en Hogarín: hogarin://tarea/${o.taskId}`,
    ];
    out.push({
      key: `${o.taskId}:${date}`,
      taskId: o.taskId,
      title: t.title,
      notes: lines.filter((l): l is string => !!l).join('\n'),
      date,
      startMinutes,
      minutes: Math.max(5, o.estMinutes),
    });
  }
  const seen = new Set<string>();
  return out.filter((e) => (seen.has(e.key) ? false : (seen.add(e.key), true)));
}

/** Huella de un evento: si cambia, hay que actualizarlo. */
export function eventSignature(e: PlannedEvent): string {
  // «v2» (0.85.1): los de todo el día pasan a UTC; así se rehacen los ya puestos.
  return ['v2', e.title, e.notes, e.date, e.startMinutes ?? '', e.minutes].join('|');
}

export type StoredEvents = Record<string, { id: string; sig: string }>;

export function parseStoredEvents(raw: string | null): StoredEvents {
  if (!raw) return {};
  try {
    const v = JSON.parse(raw) as unknown;
    return v && typeof v === 'object' ? (v as StoredEvents) : {};
  } catch {
    return {};
  }
}

/** Qué crear, qué actualizar y qué quitar (al hacerla, el evento se quita: CA5). */
export function diffEvents(desired: PlannedEvent[], stored: StoredEvents) {
  const create: PlannedEvent[] = [];
  const update: { id: string; event: PlannedEvent }[] = [];
  const keep = new Set<string>();
  for (const e of desired) {
    keep.add(e.key);
    const s = stored[e.key];
    if (!s) create.push(e);
    else if (s.sig !== eventSignature(e)) update.push({ id: s.id, event: e });
  }
  const remove = Object.entries(stored)
    .filter(([k]) => !keep.has(k))
    .map(([key, s]) => ({ key, id: s.id }));
  return { create, update, remove };
}

/** Inicio y fin del evento en hora local. */
export function eventTimes(e: PlannedEvent): { start: Date; end: Date; allDay: boolean } {
  const [y, m, d] = e.date.split('-').map(Number);
  if (e.startMinutes === null) {
    // De todo el día: medianoche UTC (lo que pide Android); con la local, salía el día antes.
    return {
      start: new Date(Date.UTC(y, m - 1, d)),
      end: new Date(Date.UTC(y, m - 1, d + 1)),
      allDay: true,
    };
  }
  const start = new Date(y, m - 1, d, Math.floor(e.startMinutes / 60), e.startMinutes % 60);
  return { start, end: new Date(start.getTime() + e.minutes * 60_000), allDay: false };
}
