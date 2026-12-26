import { and, eq, isNull } from 'drizzle-orm';

import { deleteTask, refreshEstimate } from './repo';
import { completions, routineTasks, tasks } from './schema';
import type { Db } from './types';

/**
 * Fusiona dos tareas duplicadas (0.37.0): se queda `keepId` y se le pasa el historial de
 * `dropId` (registros, tareas encadenadas detrás y rutinas); luego `dropId` se borra.
 */
export function mergeTasks(db: Db, keepId: string, dropId: string, now: Date) {
  if (keepId === dropId) throw new Error('Es la misma tarea');
  const keep = db.select().from(tasks).where(eq(tasks.id, keepId)).get();
  const drop = db.select().from(tasks).where(eq(tasks.id, dropId)).get();
  if (!keep || keep.deletedAt || !drop || drop.deletedAt) {
    throw new Error('Alguna de las tareas ya no existe');
  }
  const iso = now.toISOString();
  db.transaction((tx) => {
    tx.update(completions)
      .set({ taskId: keepId, updatedAt: iso })
      .where(and(eq(completions.taskId, dropId), isNull(completions.deletedAt)))
      .run();
    tx.update(tasks)
      .set({ afterTaskId: keepId, updatedAt: iso })
      .where(and(eq(tasks.afterTaskId, dropId), isNull(tasks.deletedAt)))
      .run();
    const links = tx.select().from(routineTasks).where(isNull(routineTasks.deletedAt)).all();
    for (const link of links.filter((l) => l.taskId === dropId)) {
      const already = links.some((l) => l.routineId === link.routineId && l.taskId === keepId);
      tx.update(routineTasks)
        .set(already ? { deletedAt: iso, updatedAt: iso } : { taskId: keepId, updatedAt: iso })
        .where(eq(routineTasks.id, link.id))
        .run();
    }
  });
  deleteTask(db, dropId, now);
  refreshEstimate(db, keepId);
}
