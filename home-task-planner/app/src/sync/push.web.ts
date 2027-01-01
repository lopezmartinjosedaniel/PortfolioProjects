import { db } from '@/db/client';
import { getLocal, setLocal } from '@/db/personalRepo';
import { log } from '@/lib/log';

import { invokeNotifyOthers, setPushToken } from './supabase';
import { currentSubscriptionToken, VAPID_PUBLIC_KEY } from './webPush';

/**
 * Versión web de sync/push.ts (0.114, PL7 A): el «token» es la suscripción a los avisos del
 * navegador. Solo se registra si la persona ya dio permiso (Ajustes › Avisos en este navegador).
 */
export const PUSH_TOKEN_KEY = 'push.token';
export const pushConfigured = Boolean(VAPID_PUBLIC_KEY);

let tokenChecked = false;

export async function registerPushToken(householdId: string, memberId: string, force = false) {
  if (!pushConfigured || (tokenChecked && !force)) return;
  tokenChecked = true;
  try {
    const token = await currentSubscriptionToken();
    if (!token) {
      tokenChecked = false;
      return;
    }
    const key = `${householdId}:${memberId}:${token}`;
    if (getLocal(db, PUSH_TOKEN_KEY) === key) return;
    await setPushToken(householdId, token);
    setLocal(db, PUSH_TOKEN_KEY, key);
    log.info('push', 'Avisos del navegador registrados');
  } catch (e) {
    tokenChecked = false;
    log.warn('push', 'No se pudieron registrar los avisos del navegador', e);
  }
}

let notifyBroken = false;

/** Despierta los dispositivos de las demás personas. Nunca hace fallar la sincronización. */
export async function notifyOthers(householdId: string) {
  if (notifyBroken) return;
  try {
    await invokeNotifyOthers(householdId);
  } catch (e) {
    notifyBroken = true;
    log.warn('push', 'No se pudo avisar a los demás (¿falta la función «avisar»?)', e);
  }
}
