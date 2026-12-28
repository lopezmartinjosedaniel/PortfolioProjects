import { useState } from 'react';

import { db } from '@/db/client';
import { getLocal, setLocal } from '@/db/personalRepo';

/** Clave local de un consejo de la primera vez (`tip.<id>`). */
export const tipKey = (id: string) => `tip.${id}`;

/**
 * Consejo que sale una sola vez en este móvil (espec. HU14.5). Se lee al montar, de forma
 * síncrona, para que no parpadee mientras carga.
 */
export function useTip(id: string): { show: boolean; dismiss: () => void } {
  const [seen, setSeen] = useState(() => getLocal(db, tipKey(id)) !== null);
  return {
    show: !seen,
    dismiss: () => {
      setLocal(db, tipKey(id), 'done');
      setSeen(true);
    },
  };
}

/** Vuelve a enseñar todos los consejos de la primera vez (Ajustes › Ayuda). */
export function resetTips() {
  for (const id of [
    'perfil',
    'widget',
    'gestos',
    'barra',
    'gastos',
    'calendario',
    'temporizador',
  ]) {
    setLocal(db, tipKey(id), null);
  }
}
