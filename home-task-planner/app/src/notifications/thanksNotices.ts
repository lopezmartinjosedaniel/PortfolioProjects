import * as Notifications from 'expo-notifications';

import { db } from '@/db/client';
import { getLocal, setLocal } from '@/db/personalRepo';
import { getMe } from '@/db/repo';
import { members } from '@/db/schema';
import { thankedRecords } from '@/db/thanks';
import { addDays, toISODate } from '@/domain/dates';
import { LOCK_SCREEN_KEY, lockChannel, lockContent, parseLockLevel } from '@/domain/lockScreen';
import { newThanks, thanksKey } from '@/domain/thanks';

import { CHANNEL_REQUESTS, type NotificationData } from './setup';

/** Avisos de gracias (0.92, QB4): se pueden apagar en Ajustes › Avisos. */
export const THANKS_NOTICES_KEY = 'avisos.gracias';
const NOTIFIED_KEY = 'gracias.avisadas';
/** Días hacia atrás que se miran y claves recordadas. */
const DAYS = 14;
const KEEP = 300;

const warn = (error: unknown) => console.warn('[gracias]', error);

/**
 * Avisa de las gracias recibidas que aún no se avisaron en este móvil («Ana te da las gracias
 * por «Fregar los platos»»). Lo usan la app abierta y el aviso push con la app cerrada. La
 * primera vez solo apunta lo que ya hay.
 */
export function notifyNewThanks(now = new Date()): number {
  const me = getMe(db);
  if (!me) return 0;
  const today = toISODate(now);
  const records = thankedRecords(db, me.id, addDays(today, -DAYS), today);
  const raw = getLocal(db, NOTIFIED_KEY);
  let notified: Set<string> | null = null;
  try {
    notified = raw === null ? null : new Set(JSON.parse(raw) as string[]);
  } catch {
    notified = null;
  }
  const fresh = newThanks(records, me.id, notified ?? new Set());
  if (notified === null || fresh.length > 0) {
    const all = records.flatMap((r) => r.thanks.map((from) => thanksKey(r.completionId, from)));
    const next = [...new Set([...(notified ?? []), ...all])].slice(-KEEP);
    setLocal(db, NOTIFIED_KEY, JSON.stringify(next));
  }
  if (notified === null || fresh.length === 0) return 0;
  if (getLocal(db, THANKS_NOTICES_KEY) === 'off') return fresh.length;
  const names = new Map(
    db
      .select({ id: members.id, name: members.name })
      .from(members)
      .all()
      .map((m) => [m.id, m.name]),
  );
  const level = parseLockLevel(getLocal(db, LOCK_SCREEN_KEY));
  const data: NotificationData = { kind: 'today', day: today };
  for (const f of fresh) {
    Notifications.scheduleNotificationAsync({
      identifier: `gracias-${thanksKey(f.completionId, f.fromId)}`,
      content: {
        ...lockContent(level, 'thanks', {
          title: `💚 ${names.get(f.fromId) ?? 'Alguien'} te da las gracias`,
          body: `Por «${f.taskTitle}».`,
        }),
        data,
      },
      trigger: { channelId: lockChannel(CHANNEL_REQUESTS, level) },
    }).catch(warn);
  }
  return fresh.length;
}
