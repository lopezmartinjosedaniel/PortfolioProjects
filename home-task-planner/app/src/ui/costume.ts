import { useSyncExternalStore } from 'react';

import type { Costume } from '@/domain/festive';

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
