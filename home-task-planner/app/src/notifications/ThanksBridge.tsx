import { isNotNull } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useEffect } from 'react';

import { db } from '@/db/client';
import { completions } from '@/db/schema';

import { notifyNewThanks } from './thanksNotices';

/** Con la app abierta, avisa de las gracias que llegan con la sincronización (0.92, QB4). */
export function ThanksBridge() {
  const { data } = useLiveQuery(
    db
      .select({ id: completions.id, thanks: completions.thanks })
      .from(completions)
      .where(isNotNull(completions.thanks)) as unknown as Parameters<typeof useLiveQuery>[0],
  );
  const rows = (data ?? []) as unknown as { id: string; thanks: string | null }[];
  const signature = rows.map((r) => `${r.id}=${r.thanks}`).join('|');
  useEffect(() => {
    try {
      notifyNewThanks();
    } catch (e) {
      console.warn('[gracias]', e);
    }
  }, [signature]);
  return null;
}
