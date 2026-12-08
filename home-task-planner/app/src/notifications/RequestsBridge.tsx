import { inArray } from 'drizzle-orm';
import * as Notifications from 'expo-notifications';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { db } from '@/db/client';
import { useMembers } from '@/db/hooks';
import { getLocal, setLocal } from '@/db/personalRepo';
import { expireRequests } from '@/db/requests';
import { tasks } from '@/db/schema';
import { newNotices, noticeKey, type InboxRequest } from '@/domain/inbox';
import { useInbox } from '@/lib/useInbox';

import { CHANNEL_REQUESTS, type NotificationData } from './setup';

const NOTIFIED_KEY = 'inbox.notified';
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
  for (const r of fresh) {
    const task = `«${titles.get(r.taskId) ?? 'una tarea'}»`;
    const who = nameOf(r.toMemberId);
    const [title, body] =
      r.status === 'open'
        ? [`${nameOf(r.fromMemberId)} te pide ${task}`, 'Toca para aceptar o decir que no puedes.']
        : r.status === 'accepted'
          ? [`${who} se encarga de ${task}`, 'Ha aceptado tu petición.']
          : [
              `${task} queda pendiente del hogar`,
              r.status === 'expired'
                ? `${who} no respondió a tiempo. La hace quien pueda.`
                : `${who} no puede. La hace quien pueda.`,
            ];
    Notifications.scheduleNotificationAsync({
      identifier: `peticion-${noticeKey(r)}`,
      content: { title, body, data },
      trigger: { channelId: CHANNEL_REQUESTS },
    }).catch(warn);
  }
}

/**
 * Avisa con una notificación de lo que te piden y de las respuestas a lo que pides cuando
 * llega con la sincronización, y caduca las peticiones vencidas al volver a la app.
 */
export function RequestsBridge() {
  const inbox = useInbox();
  const people = useMembers();

  useEffect(() => {
    const expire = () => {
      try {
        expireRequests(db, new Date());
      } catch (e) {
        warn(e);
      }
    };
    expire();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && expire());
    return () => sub.remove();
  }, []);

  // Firma estable: el efecto solo corre cuando cambia lo que hay que avisar, no en cada render
  // (escribir en local_settings vuelve a disparar las consultas en vivo).
  const items = [...inbox.incoming, ...inbox.updates];
  const signature = items.map(noticeKey).join(',');
  const latest = useRef({ items, people });
  useEffect(() => {
    latest.current = { items, people };
  });

  useEffect(() => {
    if (!inbox.meId) return;
    const { items, people } = latest.current;
    const notified = readNotified();
    const fresh = newNotices({ incoming: items, updates: [] }, notified);
    if (notified === null || fresh.length > 0) {
      const next = [...new Set([...(notified ?? []), ...items.map(noticeKey)])].slice(-KEEP);
      setLocal(db, NOTIFIED_KEY, JSON.stringify(next));
    }
    if (fresh.length > 0) {
      notify(fresh, (id) => people.find((p) => p.id === id)?.name ?? 'Alguien');
    }
  }, [inbox.meId, signature]);

  return null;
}
