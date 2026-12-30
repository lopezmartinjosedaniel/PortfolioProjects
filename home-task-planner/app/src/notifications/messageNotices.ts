import { eq, or } from 'drizzle-orm';
import * as Notifications from 'expo-notifications';

import { db } from '@/db/client';
import { chatDays, messagesSince } from '@/db/messages';
import { getLocal, getProfile, setLocal } from '@/db/personalRepo';
import { getMe } from '@/db/repo';
import { members, taskRequests, tasks } from '@/db/schema';
import {
  authorName,
  CHAT_NOTICES_KEY,
  CHAT_NOTIFIED_KEY,
  CHAT_TAB_KEY,
  noticeText,
  parseChatNotices,
  quietUntil,
  wantsNotice,
} from '@/domain/chat';
import { LOCK_SCREEN_KEY, lockChannel, lockContent, parseLockLevel } from '@/domain/lockScreen';

import { CHANNEL_MESSAGES, type NotificationData } from './setup';

const warn = (error: unknown) => console.warn('[mensajes]', error);

/** Un único aviso para todos los mensajes: cada uno nuevo sustituye al anterior (CH5). */
const NOTICE_ID = 'mensajes-del-hogar';

/** Tareas «de lo mío»: fijas para esta persona o con una petición suya o para ella. */
function myTaskIds(meId: string): Set<string> {
  const fixed = db
    .select({ id: tasks.id })
    .from(tasks)
    .where(eq(tasks.fixedMemberId, meId))
    .all()
    .map((t) => t.id);
  const asked = db
    .select({ id: taskRequests.taskId })
    .from(taskRequests)
    .where(or(eq(taskRequests.toMemberId, meId), eq(taskRequests.fromMemberId, meId)))
    .all()
    .map((r) => r.id);
  return new Set([...fixed, ...asked]);
}

/**
 * Avisa de los mensajes del hogar que aún no se avisaron en este móvil, en un solo aviso. Si
 * la persona duerme, el aviso queda para su hora de despertar. La primera vez solo apunta
 * hasta dónde hay. Lo usan la app abierta (MessagesBridge) y el aviso push con la app cerrada.
 */
export function notifyNewMessages(now = new Date(), inThread = false) {
  const me = getMe(db);
  if (!me || chatDays(db) === null) return;
  const since = getLocal(db, CHAT_NOTIFIED_KEY);
  const fresh = messagesSince(db, since ?? '').filter((m) => m.memberId !== me.id);
  const last = fresh.at(-1)?.createdAt;
  if (since === null) {
    setLocal(db, CHAT_NOTIFIED_KEY, last ?? now.toISOString());
    return;
  }
  if (!last) return;
  setLocal(db, CHAT_NOTIFIED_KEY, last);
  // Con el hilo abierto ya se ven; con la pestaña oculta o los avisos apagados, no se avisa.
  if (inThread || getLocal(db, CHAT_TAB_KEY) === 'hidden') return;
  const mode = parseChatNotices(getLocal(db, CHAT_NOTICES_KEY));
  const taskIds = mode === 'mine' ? myTaskIds(me.id) : new Set<string>();
  const wanted = fresh.filter((m) => wantsNotice(m, mode, { name: me.name, taskIds }));
  if (wanted.length === 0) return;
  const people = new Map(
    db
      .select({ id: members.id, name: members.name, deletedAt: members.deletedAt })
      .from(members)
      .all()
      .map((m) => [m.id, m]),
  );
  const { title, body } = noticeText(wanted, (id) => authorName(people.get(id)));
  const profile = getProfile(db, me.id);
  const wake = quietUntil(now, profile?.wakeMinutes, profile?.sleepMinutes);
  const level = parseLockLevel(getLocal(db, LOCK_SCREEN_KEY));
  const data: NotificationData = { kind: 'messages' };
  const channelId = lockChannel(CHANNEL_MESSAGES, level);
  Notifications.scheduleNotificationAsync({
    identifier: NOTICE_ID,
    content: { ...lockContent(level, 'messages', { title, body }), data },
    trigger: wake
      ? { type: Notifications.SchedulableTriggerInputTypes.DATE, date: wake, channelId }
      : { channelId },
  }).catch(warn);
}

/** Quita el aviso de mensajes al abrir el hilo. */
export function clearMessagesNotice() {
  Notifications.dismissNotificationAsync(NOTICE_ID).catch(() => {});
  Notifications.cancelScheduledNotificationAsync(NOTICE_ID).catch(() => {});
}
