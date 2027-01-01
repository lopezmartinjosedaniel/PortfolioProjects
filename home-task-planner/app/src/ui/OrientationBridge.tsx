import * as ScreenOrientation from 'expo-screen-orientation';
import { useEffect } from 'react';
import { Dimensions } from 'react-native';

import { MEDIUM_MIN } from './layout';

/**
 * Tablet (0.110, lienzo de UX 53, PL2 A): el móvil sigue en vertical; en pantallas grandes (el
 * lado corto de 600 dp o más: tablets y plegables abiertos) la app gira con el dispositivo.
 */
export function locksPortrait(width: number, height: number): boolean {
  return Math.min(width, height) < MEDIUM_MIN;
}

export function OrientationBridge() {
  useEffect(() => {
    const apply = () => {
      const { width, height } = Dimensions.get('screen');
      const lock = locksPortrait(width, height)
        ? ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP)
        : ScreenOrientation.unlockAsync();
      lock.catch(() => undefined);
    };
    apply();
    // Un plegable cambia de pantalla al abrirse o cerrarse.
    const sub = Dimensions.addEventListener('change', apply);
    return () => sub.remove();
  }, []);
  return null;
}
