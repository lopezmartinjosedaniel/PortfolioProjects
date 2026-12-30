import { useEffect } from 'react';

import { useChat } from '@/db/hooks';

import { notifyNewMessages } from './messageNotices';

const warn = (error: unknown) => console.warn('[mensajes]', error);

/** Hilo abierto ahora mismo en este móvil: sus mensajes ya se ven y no se avisan. */
let threadOpen = false;
export function setThreadOpen(open: boolean) {
  threadOpen = open;
}

/** Avisa de los mensajes del hogar que llegan con la sincronización (0.104, CH5). */
export function MessagesBridge() {
  const { on, list } = useChat();
  const last = list.at(-1)?.id ?? '';
  useEffect(() => {
    if (!on) return;
    try {
      notifyNewMessages(new Date(), threadOpen);
    } catch (e) {
      warn(e);
    }
  }, [on, last]);
  return null;
}
