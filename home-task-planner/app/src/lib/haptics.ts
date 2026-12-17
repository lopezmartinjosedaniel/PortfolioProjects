import { AndroidHaptics, performAndroidHapticsAsync } from 'expo-haptics';

/**
 * Respuesta física (vibración corta) de Android. Usa los efectos del sistema, así que respeta
 * el ajuste «Respuesta táctil» del móvil. Si el móvil no la admite, no pasa nada.
 */
function play(type: AndroidHaptics) {
  performAndroidHapticsAsync(type).catch(() => undefined);
}

/** Tarea hecha. */
export const hapticDone = () => play(AndroidHaptics.Confirm);
/** Marcar o desmarcar algo pequeño (un paso). */
export const hapticTick = (on: boolean) =>
  play(on ? AndroidHaptics.Toggle_On : AndroidHaptics.Toggle_Off);
/** Deshacer. */
export const hapticUndo = () => play(AndroidHaptics.Toggle_Off);
