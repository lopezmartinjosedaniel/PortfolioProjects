import * as Calendar from 'expo-calendar/legacy';

import { db } from '@/db/client';
import { getLocal, setLocal } from '@/db/personalRepo';
import {
  CALENDAR_COLOR,
  CALENDAR_ID_KEY,
  CALENDAR_MAP_KEY,
  CALENDAR_NAME,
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
 * (guardados en `calendario.eventos`) y no lee los demás (CA6).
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
      own: c.title === CALENDAR_NAME && !!c.source?.isLocalAccount,
    }));
}

async function ownCalendarId(): Promise<string> {
  const saved = getLocal(db, CALENDAR_ID_KEY);
  const all = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
  if (saved && all.some((c) => c.id === saved)) return saved;
  const existing = all.find((c) => c.title === CALENDAR_NAME && c.source?.isLocalAccount);
  const id =
    existing?.id ??
    (await Calendar.createCalendarAsync({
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
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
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

/** «Quitar del calendario» o desactivar: borra todo lo que puso Hogarín. */
export async function clearCalendarEvents() {
  const stored = parseStoredEvents(getLocal(db, CALENDAR_MAP_KEY));
  for (const s of Object.values(stored)) {
    await Calendar.deleteEventAsync(s.id).catch(() => undefined);
  }
  setLocal(db, CALENDAR_MAP_KEY, null);
}
