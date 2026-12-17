import { db } from '@/db/client';
import { useLocalSetting, useMe, useRequests } from '@/db/hooks';
import { setLocal } from '@/db/personalRepo';
import { buildInbox } from '@/domain/inbox';

import { useNow } from './useNow';

export const INBOX_SEEN_KEY = 'inbox.seenAt';

/** Bandeja de peticiones y avisos de este móvil, y cuántas cosas nuevas hay. */
export function useInbox() {
  const me = useMe();
  const requests = useRequests();
  const seenAt = useLocalSetting(INBOX_SEEN_KEY);
  const now = useNow(60_000);
  const inbox = buildInbox(requests, me?.id ?? '', new Date(now), seenAt);
  return { ...inbox, meId: me?.id ?? null };
}

/** Marca como vistas las respuestas de la bandeja. */
export function markInboxSeen(now = new Date()) {
  setLocal(db, INBOX_SEEN_KEY, now.toISOString());
}
