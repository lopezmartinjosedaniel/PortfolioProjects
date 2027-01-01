import Constants from 'expo-constants';
import { Linking, Platform } from 'react-native';

import { db } from '@/db/client';
import { getLocal, setLocal } from '@/db/personalRepo';
import { parseLatest, shouldCheck, type ReleaseNotes } from '@/domain/appVersion';

import { DOWNLOAD_PAGE } from './links';
import { log } from './log';

import notes from '../../novedades.json';

export { DOWNLOAD_PAGE };
const VERSION_URL = `${DOWNLOAD_PAGE}version.json`;
const TIMEOUT_MS = 8000;

/** Ajustes de este móvil. */
export const UPDATE_LATEST_KEY = 'update.latest';
export const UPDATE_CHECKED_KEY = 'update.checkedAt';
export const UPDATE_DISMISSED_KEY = 'update.dismissed';
export const UPDATE_SEEN_KEY = 'update.seen';

export const RELEASE_NOTES = notes as ReleaseNotes[];

export function installedVersion(): string {
  return Constants.expoConfig?.version ?? '0.0.0';
}

/** Pregunta a la página qué versión es la última y la guarda. Devuelve null si no se pudo. */
export async function checkLatest(now = new Date(), force = false): Promise<string | null> {
  // La versión web (0.112) siempre es la última publicada: no hay APK que actualizar.
  if (Platform.OS === 'web') return installedVersion();
  if (!force && !shouldCheck(getLocal(db, UPDATE_CHECKED_KEY), now)) {
    return getLocal(db, UPDATE_LATEST_KEY);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    // La página se cachea unos minutos: el parámetro pide la copia actual.
    const res = await fetch(`${VERSION_URL}?t=${now.getTime()}`, { signal: controller.signal });
    if (!res.ok) {
      log.warn('versión', `La página de descarga respondió ${res.status}`);
      return null;
    }
    const latest = parseLatest(await res.json());
    if (!latest) {
      log.warn('versión', 'version.json sin una versión válida');
      return null;
    }
    log.info('versión', `Última publicada: ${latest} (instalada: ${installedVersion()})`);
    setLocal(db, UPDATE_LATEST_KEY, latest);
    setLocal(db, UPDATE_CHECKED_KEY, now.toISOString());
    return latest;
  } catch (e) {
    log.warn('versión', 'No se pudo comprobar si hay versión nueva', e);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function openDownloadPage() {
  return Linking.openURL(DOWNLOAD_PAGE);
}
