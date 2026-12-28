import { inArray } from 'drizzle-orm';
import * as Notifications from 'expo-notifications';

import { db } from '@/db/client';
import { getLocal, setLocal } from '@/db/personalRepo';
import { getMe } from '@/db/repo';
import { requestsQuery } from '@/db/requests';
import { members, tasks } from '@/db/schema';
import { buildInbox, newNotices, noticeKey, type InboxRequest } from '@/domain/inbox';
import { LOCK_SCREEN_KEY, lockChannel, lockContent, parseLockLevel } from '@/domain/lockScreen';

import { CHANNEL_REQUESTS, type NotificationData } from './setup';

const NOTIFIED_KEY = 'inbox.notified';
const INBOX_SEEN_KEY = 'inbox.seenAt';
/** Claves recordadas: de sobra para 14 días de peticiones. */
const KEEP = 200;

const warn = (error: unknown) => console.warn('[peticiones]', error);

function readNotified(): Set<string> | null {
  const raw = getLocal(db, NOTIFIED_KEY);
  if (raw === null) return null;
  try {
    return new Set(JSON.parse(raw) as string[]);
  } catch {
    return null;
  }
}

function notify(fresh: InboxRequest[], nameOf: (id: string) => string) {
  const titles = new Map(
    db
      .select({ id: tasks.id, title: tasks.title })
      .from(tasks)
      .where(
        inArray(
          tasks.id,
          fresh.map((r) => r.taskId),
        ),
      )
      .all()
      .map((t) => [t.id, t.title]),
  );
  const data: NotificationData = { kind: 'requests' };
  const level = parseLockLevel(getLocal(db, LOCK_SCREEN_KEY));
  for (const r of fresh) {
    const task = `«${titles.get(r.taskId) ?? 'una tarea'}»`;
    const who = nameOf(r.toMemberId);
    const [title, body] =
      r.status === 'open'
        ? [`${nameOf(r.fromMemberId)} te pide ${task}`, 'Toca para aceptar o decir que no puedes.']
        : r.status === 'accepted'
          ? [`${who} se encarga de ${task}`, 'Ha aceptado tu petición.']
          : r.status === 'taken'
            ? [`${who} hace ${task} por ti`, 'Ya no está en tus tareas.']
            : [
                `${task} queda pendiente del hogar`,
                r.status === 'expired'
                  ? `${who} no respondió a tiempo. La hace quien pueda.`
                  : `${who} no puede. La hace quien pueda.`,
              ];
    Notifications.scheduleNotificationAsync({
      identifier: `peticion-${noticeKey(r)}`,
      content: {
        ...lockContent(level, r.status === 'open' ? 'request-in' : 'request-update', {
          title,
          body,
        }),
        data,
      },
      trigger: { channelId: lockChannel(CHANNEL_REQUESTS, level) },
    }).catch(warn);
  }
}

/** Avisos de peticiones (0.94, QC4): 'off' los apaga en este móvil. */
export const REQUEST_NOTICES_KEY = 'avisos.peticiones';

/**
 * Avisa de lo que te piden y de las respuestas a lo que pides que aún no se avisaron en este
 * móvil. Lo usan la app abierta (RequestsBridge) y el aviso push con la app cerrada; la lista
 * de avisados (local_settings) evita repetirlos. La primera vez solo apunta lo que ya hay.
 */
export function notifyNewRequests(now = new Date()) {
  const me = getMe(db);
  if (!me) return;
  const inbox = buildInbox(requestsQuery(db).all(), me.id, now, getLocal(db, INBOX_SEEN_KEY));
  const items = [...inbox.incoming, ...inbox.updates];
  const notified = readNotified();
  const fresh = newNotices({ incoming: items, updates: [] }, notified);
  if (notified === null || fresh.length > 0) {
    const next = [...new Set([...(notified ?? []), ...items.map(noticeKey)])].slice(-KEEP);
    setLocal(db, NOTIFIED_KEY, JSON.stringify(next));
  }
  if (fresh.length === 0) return;
  // Se pueden apagar en Ajustes › Avisos (0.94, QC4); se siguen apuntando como avisadas.
  if (getLocal(db, REQUEST_NOTICES_KEY) === 'off') return;
  const names = new Map(
    db
      .select({ id: members.id, name: members.name })
      .from(members)
      .all()
      .map((m) => [m.id, m.name]),
  );
  notify(fresh, (id) => names.get(id) ?? 'Alguien');
}
