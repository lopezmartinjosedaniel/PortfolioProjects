import * as Calendar from 'expo-calendar/legacy';

import { db } from '@/db/client';
import { getLocal, setLocal } from '@/db/personalRepo';
import {
  CALENDAR_COLOR,
  CALENDAR_ID_KEY,
  CALENDAR_MAP_KEY,
  CALENDAR_NAME,
  CALENDAR_STATUS_KEY,
  diffEvents,
  eventSignature,
  eventTimes,
  parseStoredEvents,
  type PlannedEvent,
  type StoredEvents,
} from '@/domain/calendarSync';

/**
 * Escribe en el calendario del móvil (0.81, CA1): un calendario propio «Hogarín», solo en este
 * móvil (CA2 A), u otro que se elija en Ajustes. Hogarín solo toca los eventos que creó él
 * (guardados en `calendario.eventos`). Solo con «Tener en cuenta mis citas» (0.97, CA6 B / DL)
 * cuenta cuántas citas hay cada día (`calendar/busyDays.ts`), sin guardarlas.
 */
export async function askCalendarPermission(): Promise<boolean> {
  const res = await Calendar.requestCalendarPermissionsAsync();
  return res.granted;
}

export async function hasCalendarPermission(): Promise<boolean> {
  return (await Calendar.getCalendarPermissionsAsync()).granted;
}

export type WritableCalendar = { id: string; title: string; account: string; own: boolean };

/** Calendarios donde se puede escribir, para elegir otro en Ajustes (CA2 B). */
export async function writableCalendars(): Promise<WritableCalendar[]> {
  const all = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
  return all
    .filter((c) => c.allowsModifications)
    .map((c) => ({
      id: c.id,
      title: c.title,
      account: c.source?.name ?? '',
      own: isOwn(c),
    }));
}

const isOwn = (c: Calendar.Calendar) => c.title === CALENDAR_NAME && !!c.source?.isLocalAccount;

/**
 * Sin «visible» y «sincronizado», Android guarda el calendario pero las apps de calendario no
 * lo enseñan (0.85.1): el propio se crea así y, si ya estaba creado oculto, se arregla.
 */
async function makeVisible(c: Calendar.Calendar) {
  if (!isOwn(c) || (c.isVisible !== false && c.isSynced !== false)) return;
  await Calendar.updateCalendarAsync(c.id, { isVisible: true, isSynced: true }).catch(
    () => undefined,
  );
}

async function ownCalendarId(): Promise<string> {
  const saved = getLocal(db, CALENDAR_ID_KEY);
  const all = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
  const savedCal = saved ? all.find((c) => c.id === saved) : undefined;
  if (savedCal) {
    await makeVisible(savedCal);
    return savedCal.id;
  }
  const existing = all.find(isOwn);
  if (existing) await makeVisible(existing);
  const id =
    existing?.id ??
    (await Calendar.createCalendarAsync({
      isVisible: true,
      isSynced: true,
      title: CALENDAR_NAME,
      name: 'hogarin',
      color: CALENDAR_COLOR,
      entityType: Calendar.EntityTypes.EVENT,
      source: { isLocalAccount: true, name: CALENDAR_NAME, type: 'LOCAL' },
      ownerAccount: CALENDAR_NAME,
      accessLevel: Calendar.CalendarAccessLevel.OWNER,
    }));
  setLocal(db, CALENDAR_ID_KEY, id);
  return id;
}

/** Elige otro calendario (o vuelve al propio con null): lo puesto se quita del anterior. */
export async function chooseCalendar(id: string | null) {
  await clearCalendarEvents();
  setLocal(db, CALENDAR_ID_KEY, id);
}

function details(e: PlannedEvent): Partial<Calendar.Event> {
  const { start, end, allDay } = eventTimes(e);
  return {
    title: e.title,
    notes: e.notes,
    startDate: start,
    endDate: end,
    allDay,
    // Sin recordatorio del calendario: ya avisa Hogarín (CA5).
    alarms: [],
    // Android exige que los de todo el día vayan en UTC y a medianoche (0.85.1).
    timeZone: allDay ? 'UTC' : Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
}

/** Deja el calendario con los eventos de `desired`; devuelve cuántos cambió. */
export async function syncCalendarEvents(desired: PlannedEvent[]): Promise<number> {
  const calendarId = await ownCalendarId();
  const stored: StoredEvents = parseStoredEvents(getLocal(db, CALENDAR_MAP_KEY));
  const { create, update, remove } = diffEvents(desired, stored);
  const next: StoredEvents = { ...stored };
  for (const r of remove) {
    await Calendar.deleteEventAsync(r.id).catch(() => undefined);
    delete next[r.key];
  }
  for (const u of update) {
    try {
      await Calendar.updateEventAsync(u.id, details(u.event));
      next[u.event.key] = { id: u.id, sig: eventSignature(u.event) };
    } catch {
      // Borrado a mano en el calendario (o copia restaurada en otro móvil): se crea de nuevo.
      create.push(u.event);
      delete next[u.event.key];
    }
  }
  for (const c of create) {
    const id = await Calendar.createEventAsync(calendarId, details(c));
    next[c.key] = { id, sig: eventSignature(c) };
  }
  setLocal(db, CALENDAR_MAP_KEY, JSON.stringify(next));
  return create.length + update.length + remove.length;
}

/** Cómo fue la última vez (0.85.1), para verlo en Ajustes. */
export function recordCalendarResult(
  result: { ok: true; count: number } | { ok: false; error: string },
) {
  setLocal(db, CALENDAR_STATUS_KEY, JSON.stringify({ ...result, at: new Date().toISOString() }));
}

/**
 * Al borrar los datos de este móvil (sexta fase de seguridad): quita los eventos y el propio
 * calendario «Hogarín», que si no se quedarían en el calendario del móvil sin que la app los
 * pudiera encontrar. Sin permiso, no hace nada.
 */
export async function eraseCalendar() {
  if (!(await hasCalendarPermission().catch(() => false))) return;
  await clearCalendarEvents().catch(() => undefined);
  const all = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT).catch(() => []);
  for (const c of all.filter(isOwn)) {
    await Calendar.deleteCalendarAsync(c.id).catch(() => undefined);
  }
}

/** «Quitar del calendario» o desactivar: borra todo lo que puso Hogarín. */
export async function clearCalendarEvents() {
  const stored = parseStoredEvents(getLocal(db, CALENDAR_MAP_KEY));
  for (const s of Object.values(stored)) {
    await Calendar.deleteEventAsync(s.id).catch(() => undefined);
  }
  setLocal(db, CALENDAR_MAP_KEY, null);
}
