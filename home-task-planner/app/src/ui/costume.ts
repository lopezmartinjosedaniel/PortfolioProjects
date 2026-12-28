import { useSyncExternalStore } from 'react';

import type { Costume } from '@/domain/festive';
import type { MascotColor } from '@/domain/mascot';

/**
 * Disfraz que lleva Hogarín ahora (0.47). Lo fija `CostumeBridge` según el día y el ajuste;
 * `Mascot` lo lee. Sin puente (pruebas), ninguno.
 */
let current: Costume | null = null;
const listeners = new Set<() => void>();

export function setCostume(costume: Costume | null) {
  if (costume === current) return;
  current = costume;
  listeners.forEach((l) => l());
}

export function useCostume(): Costume | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
}

/** Color de Hogarín en este móvil (0.74). Lo fija `CostumeBridge` con el ajuste. */
let color: MascotColor = 'verde';
const colorListeners = new Set<() => void>();

export function setMascotColor(next: MascotColor) {
  if (next === color) return;
  color = next;
  colorListeners.forEach((l) => l());
}

export function useMascotColor(): MascotColor {
  return useSyncExternalStore(
    (l) => {
      colorListeners.add(l);
      return () => colorListeners.delete(l);
    },
    () => color,
  );
}
