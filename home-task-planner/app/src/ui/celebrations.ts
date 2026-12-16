import { useSyncExternalStore } from 'react';

import { burstOrigin, justFinished, type BurstKind, type Point } from '@/domain/confetti';

/** Ajuste local: «off» quita el confeti (0.41). */
export const CONFETTI_KEY = 'ui.confetti';

export type Burst = { id: number; kind: BurstKind; origin: Point | null };

let bursts: Burst[] = [];
let nextId = 1;
let touch: (Point & { at: number }) | null = null;
let lastDoneAt: number | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Apunta dónde se ha tocado (el ✓ o el final del deslizamiento) para que el confeti salga de ahí. */
export function noteTouch(x: number, y: number) {
  touch = { x, y, at: Date.now() };
}

/** Lanza una celebración. Varias a la vez se dibujan juntas; como mucho, las 3 últimas. */
export function celebrate(kind: BurstKind) {
  const now = Date.now();
  if (kind === 'done') lastDoneAt = now;
  const origin = kind === 'done' ? burstOrigin(touch, now) : null;
  bursts = [...bursts.slice(-2), { id: nextId++, kind, origin }];
  emit();
}

/** «¡Todo hecho por hoy!»: lluvia de confeti, solo si lo último se acaba de marcar. */
export function celebrateAllDone() {
  if (!justFinished(lastDoneAt, Date.now())) return;
  lastDoneAt = null;
  celebrate('allDone');
}

/** Quita una celebración que ya ha acabado. */
export function endBurst(id: number) {
  bursts = bursts.filter((b) => b.id !== id);
  emit();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useBursts(): Burst[] {
  return useSyncExternalStore(subscribe, () => bursts);
}

/** Solo para las pruebas. */
export function resetCelebrations() {
  bursts = [];
  touch = null;
  lastDoneAt = null;
}
