import { useSyncExternalStore } from 'react';

import {
  burstOrigin,
  justFinished,
  type BurstKind,
  type Metal,
  type Point,
} from '@/domain/confetti';

/**
 * Ajuste local: cuánto confeti (0.107, CF3 A): «nada», «poco», «normal» (sin valor) o «mucho».
 * Hasta la 0.106 solo había «off», que se lee como Nada.
 */
export const CONFETTI_KEY = 'ui.confetti';

export type Burst = { id: number; kind: BurstKind; origin: Point | null; metal?: Metal | null };

let bursts: Burst[] = [];
let nextId = 1;
let touch: (Point & { at: number }) | null = null;
let lastDoneAt: number | null = null;
/** Cuántas tareas se han marcado desde que se abrió la app (para que Hogarín salte, 0.75). */
let doneTick = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Apunta dónde se ha tocado (el ✓ o el final del deslizamiento) para que el confeti salga de ahí. */
export function noteTouch(x: number, y: number) {
  touch = { x, y, at: Date.now() };
}

/**
 * Lanza una celebración. Varias a la vez se dibujan juntas; como mucho, las 3 últimas. `at`
 * fija desde dónde sale (las chispas de la racha salen de la llama).
 */
export function celebrate(kind: BurstKind, at: Point | null = null, metal: Metal | null = null) {
  const now = Date.now();
  if (kind === 'done') {
    lastDoneAt = now;
    doneTick++;
  }
  const origin = at ?? (kind === 'done' ? burstOrigin(touch, now) : null);
  bursts = [...bursts.slice(-2), { id: nextId++, kind, origin, metal }];
  emit();
}

/** ¿Se acaba de marcar algo? (la racha solo celebra si sube por eso, no al sincronizar). */
export function recentlyDone(): boolean {
  return justFinished(lastDoneAt, Date.now());
}

/** «¡Todo hecho por hoy!»: fiesta de confeti, solo si lo último se acaba de marcar. */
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

/** Sube con cada tarea marcada (Hogarín salta en la cabecera de Hoy). */
export function useDoneTick(): number {
  return useSyncExternalStore(subscribe, () => doneTick);
}

/** Solo para las pruebas. */
export function resetCelebrations() {
  bursts = [];
  touch = null;
  lastDoneAt = null;
  doneTick = 0;
}
