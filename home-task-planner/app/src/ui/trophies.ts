import { useSyncExternalStore } from 'react';

import type { Tier } from '@/domain/challenges';

/** Un trofeo para el aviso emergente (TrophyToast). */
export type Trophy = { key: string; tier: Tier; title: string; description: string };

let queue: Trophy[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Añade trofeos a la cola; se muestran de uno en uno. */
export function pushTrophies(list: Trophy[]) {
  if (list.length === 0) return;
  queue = [...queue, ...list];
  emit();
}

/** Quita el que se está mostrando. */
export function shiftTrophy() {
  queue = queue.slice(1);
  emit();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useCurrentTrophy(): Trophy | null {
  return useSyncExternalStore(subscribe, () => queue[0] ?? null);
}

export const TIER_LABEL: Record<Tier, string> = {
  bronce: 'bronce',
  plata: 'plata',
  oro: 'oro',
  platino: 'platino',
};

/** Colores fijos del trofeo (iguales en tema claro y oscuro: el aviso siempre es oscuro). */
export const TIER_COLOR: Record<Tier, string> = {
  bronce: '#D08A4E',
  plata: '#C3CBD3',
  oro: '#F2C14E',
  platino: '#A9D6F0',
};
