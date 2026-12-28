import { allowScreenCaptureAsync, preventScreenCaptureAsync } from 'expo-screen-capture';
import { useEffect } from 'react';

/**
 * Sin capturas ni miniatura en «Recientes» mientras se ve un secreto (0.72, hallazgo 34):
 * el código de recuperación abre el hogar y las copias. Cada pantalla usa su propia clave, así
 * que al salir de una no se desbloquea otra. Nunca rompe la app.
 */
export function useSecureScreen(key: string, active = true) {
  useEffect(() => {
    if (!active) return;
    preventScreenCaptureAsync(key).catch(() => undefined);
    return () => {
      allowScreenCaptureAsync(key).catch(() => undefined);
    };
  }, [key, active]);
}
