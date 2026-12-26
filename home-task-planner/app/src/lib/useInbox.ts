import { db } from '@/db/client';
import { useLocalSetting, useMe, useRequests } from '@/db/hooks';
import { setLocal } from '@/db/personalRepo';
import { buildInbox } from '@/domain/inbox';
import {
  INBOX_ACTIONS_KEY,
  parseMarks,
  prune,
  requestNoticeKey,
  returnedSince,
  visibility,
  type NoticeMarks,
} from '@/domain/inboxActions';

import { useNow } from './useNow';

export const INBOX_SEEN_KEY = 'inbox.seenAt';

/**
 * Bandeja de peticiones y avisos de este móvil, y cuántas cosas nuevas hay. Desde la 0.78, lo
 * archivado, aplazado o eliminado no cuenta en la campana; lo aplazado que vuelve, sí.
 * `all` trae la bandeja sin filtrar (para los avisos del sistema, que no cambian).
 */
export function useInbox() {
  const me = useMe();
  const requests = useRequests();
  const seenAt = useLocalSetting(INBOX_SEEN_KEY);
  const marks = parseMarks(useLocalSetting(INBOX_ACTIONS_KEY));
  const now = useNow(60_000);
  const at = new Date(now);
  const all = buildInbox(requests, me?.id ?? '', at, seenAt);
  const live = <R extends { id: string; status: string }>(list: R[]) =>
    list.filter((r) => visibility(marks, requestNoticeKey(r.id, r.status), at) === 'live');
  const incoming = live(all.incoming);
  const updates = live(all.updates);
  const unseenUpdates = updates.filter((r) => !seenAt || (r.respondedAt ?? '') > seenAt).length;
  const returned = returnedSince(
    marks,
    [...incoming, ...updates].map((r) => requestNoticeKey(r.id, r.status)),
    at,
    seenAt,
  );
  return {
    all,
    incoming,
    outgoing: all.outgoing,
    updates,
    unseen: incoming.length + unseenUpdates + returned,
    marks,
    meId: me?.id ?? null,
  };
}

/** Marca como vistas las respuestas de la bandeja. */
export function markInboxSeen(now = new Date()) {
  setLocal(db, INBOX_SEEN_KEY, now.toISOString());
}

/** Guarda lo archivado, aplazado y eliminado (y olvida lo de hace más de 14 días). */
export function saveInboxMarks(marks: NoticeMarks, now = new Date()) {
  const next = prune(marks, now);
  setLocal(db, INBOX_ACTIONS_KEY, Object.keys(next).length ? JSON.stringify(next) : null);
}
