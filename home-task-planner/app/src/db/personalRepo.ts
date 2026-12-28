import { and, eq, isNull } from 'drizzle-orm';

import type { Absence } from '@/domain/absences';
import type { ISODate } from '@/domain/dates';
import { parseGroupLink } from '@/domain/groupChat';
import { parsePreferences, type DailyRoutine, type Preferences } from '@/domain/profile';
import type { Strictness } from '@/domain/suggestions';
import { newId } from '@/lib/id';

import { getHousehold } from './repo';
import { absences, householdSettings, localSettings, profiles } from './schema';
import { assignPending } from './sharing';
import type { Db } from './types';

// ── Ausencias y vacaciones ─────────────────────────────────────────────

export const absencesQuery = (db: Db) =>
  db.select().from(absences).where(isNull(absences.deletedAt)).orderBy(absences.startDate);

export function loadAbsences(db: Db): Absence[] {
  return absencesQuery(db).all();
}

export type AbsenceInput = {
  /** null = vacaciones de todo el hogar. */
  memberId: string | null;
  startDate: ISODate;
  endDate: ISODate;
  /** 0.96 (AH): minuto en que se va el primer día; null o sin dar = el día entero. */
  startTime?: number | null;
  /** 0.96 (AH): minuto en que vuelve el último día; null o sin dar = el día entero. */
  endTime?: number | null;
  today: ISODate;
  now: Date;
};

/** Añade vacaciones o una ausencia y reparte de nuevo lo que toque (espec. M10). */
export function addAbsence(db: Db, input: AbsenceInput): string {
  if (input.endDate < input.startDate) throw new RangeError('La vuelta es antes de la ida');
  const startTime = input.startTime ?? null;
  const endTime = input.endTime ?? null;
  if (startTime !== null && !(Number.isInteger(startTime) && startTime >= 0 && startTime < 1440)) {
    throw new RangeError('Hora de salida no válida');
  }
  if (endTime !== null && !(Number.isInteger(endTime) && endTime > 0 && endTime <= 1440)) {
    throw new RangeError('Hora de vuelta no válida');
  }
  if (
    input.startDate === input.endDate &&
    startTime !== null &&
    endTime !== null &&
    endTime <= startTime
  ) {
    throw new RangeError('La vuelta es antes de la ida');
  }
  const household = getHousehold(db);
  if (!household) throw new Error('No hay hogar');
  const id = newId();
  const iso = input.now.toISOString();
  db.insert(absences)
    .values({
      id,
      householdId: household.id,
      memberId: input.memberId,
      startDate: input.startDate,
      endDate: input.endDate,
      startTime,
      endTime,
      createdAt: iso,
      updatedAt: iso,
    })
    .run();
  assignPending(db, input.today, input.now);
  return id;
}

export function deleteAbsence(db: Db, id: string, today: ISODate, now: Date) {
  const iso = now.toISOString();
  db.update(absences).set({ deletedAt: iso, updatedAt: iso }).where(eq(absences.id, id)).run();
  assignPending(db, today, now);
}

// ── Perfil (formulario inicial) ────────────────────────────────────────

export type Profile = DailyRoutine & { preferences: Preferences; completedAt: string | null };

export const EMPTY_PROFILE: Profile = {
  wakeMinutes: null,
  sleepMinutes: null,
  awayMask: 0,
  awayFrom: null,
  awayTo: null,
  teleworkMask: 0,
  preferences: {},
  completedAt: null,
};

export function getProfile(db: Db, memberId: string): Profile | null {
  const row = db
    .select()
    .from(profiles)
    .where(and(eq(profiles.id, memberId), isNull(profiles.deletedAt)))
    .get();
  if (!row) return null;
  return { ...row, preferences: parsePreferences(row.preferences) };
}

/** Preferencias de todas las personas: memberId → { título → like/avoid }. */
export function allPreferences(db: Db): Map<string, Preferences> {
  const rows = db.select().from(profiles).where(isNull(profiles.deletedAt)).all();
  return new Map(rows.map((r) => [r.id, parsePreferences(r.preferences)]));
}

export function saveProfile(db: Db, memberId: string, profile: Profile, now: Date) {
  const household = getHousehold(db);
  if (!household) throw new Error('No hay hogar');
  const iso = now.toISOString();
  const values = {
    wakeMinutes: profile.wakeMinutes,
    sleepMinutes: profile.sleepMinutes,
    awayMask: profile.awayMask,
    awayFrom: profile.awayFrom,
    awayTo: profile.awayTo,
    teleworkMask: profile.teleworkMask,
    preferences: JSON.stringify(profile.preferences),
    completedAt: profile.completedAt ?? iso,
    updatedAt: iso,
  };
  db.insert(profiles)
    .values({ id: memberId, householdId: household.id, createdAt: iso, ...values })
    .onConflictDoUpdate({ target: profiles.id, set: values })
    .run();
}

export function getStrictness(db: Db): Strictness {
  const household = getHousehold(db);
  if (!household) return 'normal';
  const row = db
    .select()
    .from(householdSettings)
    .where(eq(householdSettings.id, household.id))
    .get();
  return (row?.strictness as Strictness | undefined) ?? 'normal';
}

export function setStrictness(db: Db, strictness: Strictness, now: Date) {
  const household = getHousehold(db);
  if (!household) throw new Error('No hay hogar');
  const iso = now.toISOString();
  db.insert(householdSettings)
    .values({
      id: household.id,
      householdId: household.id,
      strictness,
      createdAt: iso,
      updatedAt: iso,
    })
    .onConflictDoUpdate({ target: householdSettings.id, set: { strictness, updatedAt: iso } })
    .run();
}

/**
 * Guarda (o quita, con null) el enlace del grupo del hogar (0.79). Solo enlaces que reconoce
 * `parseGroupLink`; el servidor exige lo mismo.
 */
export function setGroupLink(db: Db, link: string | null, now: Date) {
  const household = getHousehold(db);
  if (!household) throw new Error('No hay hogar');
  const groupLink = link === null ? null : (parseGroupLink(link)?.url ?? null);
  if (link !== null && !groupLink) throw new Error('Enlace de grupo no válido');
  const iso = now.toISOString();
  db.insert(householdSettings)
    .values({
      id: household.id,
      householdId: household.id,
      groupLink,
      createdAt: iso,
      updatedAt: iso,
    })
    .onConflictDoUpdate({ target: householdSettings.id, set: { groupLink, updatedAt: iso } })
    .run();
}

// ── Ajustes solo de este móvil ─────────────────────────────────────────

export function getLocal(db: Db, key: string): string | null {
  return db.select().from(localSettings).where(eq(localSettings.key, key)).get()?.value ?? null;
}

export function setLocal(db: Db, key: string, value: string | null) {
  if (value === null) {
    db.delete(localSettings).where(eq(localSettings.key, key)).run();
    return;
  }
  db.insert(localSettings)
    .values({ key, value })
    .onConflictDoUpdate({ target: localSettings.key, set: { value } })
    .run();
}
