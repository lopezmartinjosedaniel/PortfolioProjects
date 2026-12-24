import { db } from '@/db/client';
import { setLocal } from '@/db/personalRepo';
import type { ReminderMode } from '@/domain/reminders';
import type { DayMinutes } from '@/domain/time';

/** Ajustes de este móvil (0.73): cómo avisa y a qué hora llega el resumen del día. */
export const REMINDER_MODE_KEY = 'avisos.modo';
export const DIGEST_TIME_KEY = 'avisos.resumen';

export function setReminderMode(mode: ReminderMode) {
  setLocal(db, REMINDER_MODE_KEY, mode === 'each' ? null : mode);
}

export function setDigestMinutes(minutes: DayMinutes | null) {
  setLocal(db, DIGEST_TIME_KEY, minutes === null ? null : String(minutes));
}

export function parseDigestMinutes(value: string | null | undefined): DayMinutes | null {
  const n = Number(value);
  return value && Number.isInteger(n) && n >= 0 && n < 24 * 60 ? n : null;
}
