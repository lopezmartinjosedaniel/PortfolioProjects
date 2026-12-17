import * as Updates from 'expo-updates';
import { useEffect } from 'react';
import { Appearance, AppState } from 'react-native';

import {
  readThemePreference,
  resolveScheme,
  scheme,
  THEME_KEY,
  type ThemePreference,
} from './theme';

/** Recarga la app para pintarla con el otro tema (en desarrollo no se puede: se ve al reabrir). */
async function reload() {
  try {
    await Updates.reloadAsync();
  } catch (e) {
    console.warn('[tema] no se pudo recargar', e);
  }
}

function applyNative(preference: ThemePreference) {
  // Diálogos y selectores nativos con el mismo tema que la app.
  Appearance.setColorScheme(preference === 'auto' ? 'unspecified' : preference);
}

/** Guarda el tema elegido en Hogar y recarga si cambia lo que se ve. */
export function setThemePreference(preference: ThemePreference) {
  globalThis.localStorage?.setItem(THEME_KEY, preference);
  applyNative(preference);
  if (resolveScheme(preference, Appearance.getColorScheme()) !== scheme) void reload();
}

/** Sigue al sistema en «Automático»: si cambia a claro u oscuro, recarga la app. */
export function ThemeBridge() {
  useEffect(() => {
    applyNative(readThemePreference());
    const check = () => {
      if (resolveScheme(readThemePreference(), Appearance.getColorScheme()) !== scheme) {
        void reload();
      }
    };
    const a = Appearance.addChangeListener(check);
    const b = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => {
      a.remove();
      b.remove();
    };
  }, []);
  return null;
}
