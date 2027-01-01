import { useEffect, useState } from 'react';

import { achievementsData, cachedAchievements } from '@/db/achievementsData';
import { db } from '@/db/client';
import type { ISODate } from '@/domain/dates';

/** Lo que tarda la animación del check: los logros se recalculan después (revisión 0.107, RN3 A). */
export const ACHIEVEMENTS_DEFER_MS = 450;

/**
 * Los logros del hogar sin frenar el toque: al abrir se calculan enseguida; cuando cambian las
 * tareas (`deps`), se sigue enseñando el valor anterior y se recalcula tras la animación del
 * check. Si ya está calculado para el estado actual, se usa al momento.
 */
export function useAchievements(today: ISODate, deps: readonly unknown[]) {
  const [late, setLate] = useState(() => achievementsData(db, today));
  useEffect(() => {
    if (cachedAchievements(db, today)) return;
    const handle = setTimeout(() => setLate(achievementsData(db, today)), ACHIEVEMENTS_DEFER_MS);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today, ...deps]);
  return cachedAchievements(db, today) ?? late;
}
