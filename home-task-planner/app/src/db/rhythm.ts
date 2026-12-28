import { isNull } from 'drizzle-orm';

import { rhythmPlan, type RhythmChange, type RhythmStep, type RhythmTask } from '@/domain/rhythm';

import { updateTask } from './repo';
import { tasks } from './schema';
import type { Db } from './types';

/** Tareas vivas con lo que necesita «Bajar el ritmo» (0.95, QD4). */
export function rhythmTasks(db: Db): RhythmTask[] {
  return db
    .select()
    .from(tasks)
    .where(isNull(tasks.deletedAt))
    .all()
    .map((t) => ({
      id: t.id,
      title: t.title,
      roomId: t.roomId,
      wholeHouse: !!t.wholeHouse,
      frequencyDays: t.frequencyDays,
      estMinutes: t.estMinutes,
      oneOff: !!t.oneOff,
      recurrence: t.recurrence,
      afterTaskId: t.afterTaskId,
    }));
}

export function planRhythm(db: Db, roomId: string | null, step: RhythmStep): RhythmChange[] {
  return rhythmPlan(rhythmTasks(db), roomId, step);
}

/** Aplica los cambios y devuelve cómo deshacerlos. */
export function applyRhythm(db: Db, changes: RhythmChange[], now: Date): () => void {
  for (const c of changes) updateTask(db, c.id, { frequencyDays: c.to }, now);
  return () => {
    const at = new Date();
    for (const c of changes) updateTask(db, c.id, { frequencyDays: c.from }, at);
  };
}
