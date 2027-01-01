import * as Updates from 'expo-updates';
import { useEffect } from 'react';
import { Appearance, AppState, Dimensions } from 'react-native';

import { COLOR_KEY, type ColorSource } from './dynamicColor';
import {
  colorSource,
  fontScale,
  look,
  readThemePreference,
  resolveLook,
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
  // En el navegador no existe (versión web, tablero 53).
  Appearance.setColorScheme?.(
    preference === 'auto' ? 'unspecified' : preference === 'black' ? 'dark' : preference,
  );
}

/** Guarda el tema elegido en Hogar y recarga si cambia lo que se ve. */
export function setThemePreference(preference: ThemePreference) {
  globalThis.localStorage?.setItem(THEME_KEY, preference);
  applyNative(preference);
  if (resolveLook(preference, Appearance.getColorScheme()) !== look) void reload();
}

/** Verde de Hogarín o colores del móvil (0.73); recarga para pintarlo. */
export function setColorSource(source: ColorSource) {
  if (source === 'movil') globalThis.localStorage?.setItem(COLOR_KEY, 'movil');
  else globalThis.localStorage?.removeItem(COLOR_KEY);
  if (source !== colorSource) void reload();
}

/** Sigue al sistema en «Automático»: si cambia a claro u oscuro, recarga la app. */
export function ThemeBridge() {
  useEffect(() => {
    applyNative(readThemePreference());
    const check = () => {
      if (resolveLook(readThemePreference(), Appearance.getColorScheme()) !== look) {
        void reload();
      }
    };
    const a = Appearance.addChangeListener(check);
    // Tamaño de letra del móvil: los títulos se calculan al cargar (theme.heading).
    const c = Dimensions.addEventListener(
      'change',
      ({ window }: { window: { fontScale: number } }) => {
        if (Math.abs(window.fontScale - fontScale) > 0.01) void reload();
      },
    );
    const b = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => {
      a.remove();
      c.remove();
      b.remove();
    };
  }, []);
  return null;
}
