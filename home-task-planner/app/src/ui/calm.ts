import { useSyncExternalStore } from 'react';

import { getLocal, setLocal } from '@/db/personalRepo';
import type { Db } from '@/db/types';
import { CALM_KEY } from '@/domain/calm';

/**
 * Modo calma (0.99, QE2): se lee una vez de los ajustes de este móvil al abrir la app
 * (`loadCalm`, en el layout raíz) y se guarda en memoria, para que cada fila de tarea no tenga
 * que consultarlo. Sin cargar (pruebas), apagado.
 */
let calm = false;
const listeners = new Set<() => void>();

const current = () => calm;

export function loadCalm(db: Db) {
  calm = getLocal(db, CALM_KEY) === '1';
  for (const l of listeners) l();
}

/** Si el modo calma está puesto (sin suscribirse; para funciones que no son componentes). */
export const isCalm = () => current();

export function useCalm(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    current,
    current,
  );
}

export function setCalm(db: Db, on: boolean) {
  setLocal(db, CALM_KEY, on ? '1' : null);
  calm = on;
  for (const l of listeners) l();
}

/** Solo para pruebas. */
export function resetCalmForTests(value = false) {
  calm = value;
  for (const l of listeners) l();
}
