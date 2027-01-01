import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';

import { db } from '@/db/client';
import { getLocal, setLocal } from '@/db/personalRepo';
import { log } from '@/lib/log';

import { invokeNotifyOthers, setPushToken } from './supabase';

/**
 * Avisos al momento (push, Firebase Cloud Messaging). Al subir cambios se pide a la función
 * «avisar» que despierte los móviles de las demás personas; el aviso no lleva contenido: el
 * móvil que lo recibe sincroniza y enseña él mismo los avisos (ver notifications/backgroundTask).
 */
export const PUSH_TOKEN_KEY = 'push.token';

/** Este APK se compiló con Firebase (variable GOOGLE_SERVICES_JSON en la CI). */
export const pushConfigured = Boolean(
  (Constants.expoConfig?.android as { googleServicesFile?: string } | undefined)
    ?.googleServicesFile,
);

let tokenChecked = false;

/** Registra el token de este móvil en el servidor (una vez por arranque, si cambió). */
export async function registerPushToken(householdId: string, memberId: string, force = false) {
  if (!pushConfigured || (tokenChecked && !force)) return;
  tokenChecked = true;
  try {
    const { data: token } = await Notifications.getDevicePushTokenAsync();
    const key = `${householdId}:${memberId}:${String(token)}`;
    if (getLocal(db, PUSH_TOKEN_KEY) === key) return;
    await setPushToken(householdId, String(token));
    setLocal(db, PUSH_TOKEN_KEY, key);
    log.info('push', 'Token de avisos registrado');
  } catch (e) {
    tokenChecked = false;
    log.warn('push', 'No se pudo registrar el token de avisos', e);
  }
}

/** La función «avisar» falló en este arranque (sin desplegar, sin secreto…): no se insiste. */
let notifyBroken = false;

/** Despierta los móviles de las demás personas. Nunca hace fallar la sincronización. */
export async function notifyOthers(householdId: string) {
  if (notifyBroken) return;
  try {
    await invokeNotifyOthers(householdId);
  } catch (e) {
    notifyBroken = true;
    log.warn('push', 'No se pudo avisar a los demás móviles (¿falta la función «avisar»?)', e);
  }
}
