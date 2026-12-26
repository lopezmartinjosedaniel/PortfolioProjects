import { useEffect, useRef, useState } from 'react';

import { hapticDone } from '@/lib/haptics';

import { celebrate } from './celebrations';

/** Lo que dura la animación de «hecha» antes de mover la tarea a «Hechas hoy». */
export const COMPLETE_DELAY_MS = 700;

/**
 * Marca una tarea con respuesta inmediata (0.29): vibra, la fila enseña el ✓ con una pequeña
 * animación y, al acabar, se completa de verdad (o se pide el coste, si es una compra). Desde la
 * 0.75 espera 0,7 s: el ✓ se dibuja y la fila sale de lado antes de pasar a «Hechas hoy».
 */
export function useCompleting() {
  const [completingId, setCompletingId] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const complete = (taskId: string, run: () => void) => {
    if (completingId) return;
    hapticDone();
    celebrate('done');
    setCompletingId(taskId);
    timer.current = setTimeout(() => {
      setCompletingId(null);
      run();
    }, COMPLETE_DELAY_MS);
  };
  return { completingId, complete };
}
