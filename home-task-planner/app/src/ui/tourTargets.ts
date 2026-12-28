import { useSyncExternalStore } from 'react';
import type { HostInstance } from 'react-native';

import type { Rect, TourStep, TourTarget } from '@/domain/tour';

type Anchor = Exclude<TourTarget, null>;

/**
 * Tutorial en varias pantallas (0.43). Cada pantalla marca lo que el tutorial puede resaltar con
 * `useTourAnchor` y el anfitrión (`TourHost`) lo mide al llegar al paso. `reveal` deja el
 * elemento a la vista antes de medirlo (p. ej. subir la lista de Hoy).
 */
const anchors = new Map<Anchor, { view: HostInstance | null; reveal?: () => void }>();

export function useTourAnchor(id: Anchor, reveal?: () => void) {
  return (view: HostInstance | null) => {
    if (view) anchors.set(id, { view, reveal });
    else if (anchors.get(id)?.view) anchors.delete(id);
  };
}

const measureOnce = (v: HostInstance) =>
  new Promise<Rect | null>((resolve) =>
    v.measureInWindow((x, y, width, height) =>
      resolve(width > 0 && height > 0 ? { x, y, width, height } : null),
    ),
  );

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Mide un elemento marcado. Al cambiar de pantalla, espera a que acabe la transición y a que la
 * pantalla lo haya marcado (hasta ~2 s); si no aparece, el paso sale sin resaltar nada.
 */
export async function measureAnchor(id: Anchor, settleMs: number): Promise<Rect | null> {
  await wait(settleMs);
  for (let i = 0; i < 10; i++) {
    const a = anchors.get(id);
    if (a?.view) {
      a.reveal?.();
      if (a.reveal) await wait(60);
      const rect = await measureOnce(a.view);
      if (rect) return rect;
    }
    await wait(180);
  }
  return null;
}

/** El tutorial en curso (lo arranca Hoy y lo enseña `TourHost`). */
export type TourRun = {
  steps: TourStep[];
  finalAction?: { label: string; onPress: () => void };
  onFinish: (how: 'done' | 'skipped') => void;
};

let run: TourRun | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function startTour(next: TourRun) {
  run = next;
  emit();
}

export function endTour() {
  run = null;
  emit();
}

/** Actualiza los pasos sin reiniciar (llegan las tareas, cambia el nombre…). */
export function updateTour(steps: TourStep[]) {
  if (!run) return;
  run = { ...run, steps };
  emit();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useTourRun(): TourRun | null {
  return useSyncExternalStore(subscribe, () => run);
}
