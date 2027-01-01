import { useEffect } from 'react';
import { AppState } from 'react-native';

import { db } from '@/db/client';
import { getLocal, setLocal } from '@/db/personalRepo';
import { getMe } from '@/db/repo';

import { checkLatest, installedVersion, UPDATE_SEEN_KEY } from './appUpdate';

/** Aviso de una vez en Casa de que las herramientas cambiaron de sitio (0.106, MV6 A). */
export const MOVED_TOOLS_TIP = 'herramientas';

/** Primera versión que guarda qué novedades se han visto: quien venga de ella o antes las verá. */
const FIRST_TRACKED = '0.13.0';

/**
 * Mira si hay una versión nueva en la página de descarga al abrir la app y al volver a ella
 * (como mucho cada 6 h), y apunta la versión instalada para enseñar sus novedades una vez.
 */
export function UpdateBridge() {
  useEffect(() => {
    if (getLocal(db, UPDATE_SEEN_KEY) === null) {
      // Con hogar ya creado, viene de una versión anterior; si no, es una instalación nueva.
      const upgrading = Boolean(getMe(db));
      setLocal(db, UPDATE_SEEN_KEY, upgrading ? FIRST_TRACKED : installedVersion());
      // En una instalación nueva no hay nada que «ha cambiado de sitio».
      if (!upgrading) setLocal(db, `tip.${MOVED_TOOLS_TIP}`, 'done');
    }
    void checkLatest();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void checkLatest();
    });
    return () => sub.remove();
  }, []);
  return null;
}
