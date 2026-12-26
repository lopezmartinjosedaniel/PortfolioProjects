import { useEffect } from 'react';
import { AppState } from 'react-native';

import { db } from '@/db/client';
import { expireRequests } from '@/db/requests';
import { noticeKey } from '@/domain/inbox';
import { useInbox } from '@/lib/useInbox';

import { notifyNewRequests } from './requestNotices';

const warn = (error: unknown) => console.warn('[peticiones]', error);

/**
 * Avisa con una notificación de lo que te piden y de las respuestas a lo que pides cuando
 * llega con la sincronización, y caduca las peticiones vencidas al volver a la app.
 */
export function RequestsBridge() {
  const inbox = useInbox();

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
  const signature = [...inbox.all.incoming, ...inbox.all.updates].map(noticeKey).join(',');
  useEffect(() => {
    if (!inbox.meId) return;
    try {
      notifyNewRequests();
    } catch (e) {
      warn(e);
    }
  }, [inbox.meId, signature]);

  return null;
}
