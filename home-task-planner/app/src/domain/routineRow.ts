/** Lo que la fila de una rutina necesita (subconjunto de RoutineView). */
export type RoutineRowInput = {
  enabled: boolean;
  activeToday: boolean;
  pendingCount: number;
  doneCount: number;
  taskCount: number;
  pendingMinutes: number;
  /** «7:30» o null sin hora. */
  time: string | null;
  days: string;
};

/**
 * Rutinas en filas (0.61): arriba las de hoy con algo que hacer o hecho, con su progreso y
 * «Empezar» o «Seguir»; abajo el resto.
 */
export function routineRow(r: RoutineRowInput): {
  today: boolean;
  meta: string;
  progress: number;
  cta: 'Empezar' | 'Seguir' | null;
} {
  const tareas = (n: number) => `${n} ${n === 1 ? 'tarea' : 'tareas'}`;
  const today = r.enabled && r.activeToday && r.pendingCount + r.doneCount > 0;
  const total = r.pendingCount + r.doneCount;
  if (!r.enabled) {
    return { today: false, meta: `Desactivada · ${tareas(r.taskCount)}`, progress: 0, cta: null };
  }
  if (today) {
    const parts = [r.time, r.pendingCount > 0 ? tareas(r.pendingCount) : 'hecha hoy'];
    if (r.pendingCount > 0) parts.push(`~${r.pendingMinutes} min`);
    return {
      today,
      meta: parts.filter(Boolean).join(' · '),
      progress: total > 0 ? r.doneCount / total : 0,
      cta: r.pendingCount === 0 ? null : r.doneCount > 0 ? 'Seguir' : 'Empezar',
    };
  }
  return {
    today,
    meta: [r.days, r.time, tareas(r.taskCount)].filter(Boolean).join(' · '),
    progress: 0,
    cta: null,
  };
}
