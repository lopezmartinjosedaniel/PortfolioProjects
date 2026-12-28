import { and, asc, eq, isNotNull, isNull } from 'drizzle-orm';

import { planSteps, stepProgress, type StepDraft, type StepProgress } from '@/domain/steps';
import { newId } from '@/lib/id';

import { taskSteps, tasks } from './schema';
import type { Db } from './types';

/** Pasos de una tarea, en orden. */
export function taskStepsOf(db: Db, taskId: string) {
  return db
    .select()
    .from(taskSteps)
    .where(and(eq(taskSteps.taskId, taskId), isNull(taskSteps.deletedAt)))
    .orderBy(asc(taskSteps.position), asc(taskSteps.createdAt))
    .all();
}

/** Guarda los pasos del formulario: los que siguen conservan su marca. */
export function setTaskSteps(db: Db, taskId: string, drafts: StepDraft[], now: Date) {
  const task = db.select().from(tasks).where(eq(tasks.id, taskId)).get();
  if (!task) throw new Error('La tarea no existe');
  const iso = now.toISOString();
  const changes = planSteps(taskStepsOf(db, taskId), drafts);
  db.transaction((tx) => {
    for (const s of changes.insert) {
      tx.insert(taskSteps)
        .values({
          id: newId(),
          householdId: task.householdId,
          taskId,
          title: s.title,
          position: s.position,
          checkedAt: null,
          createdAt: iso,
          updatedAt: iso,
        })
        .run();
    }
    for (const s of changes.update) {
      tx.update(taskSteps)
        .set({ title: s.title, position: s.position, updatedAt: iso })
        .where(eq(taskSteps.id, s.id))
        .run();
    }
    for (const id of changes.remove) {
      tx.update(taskSteps)
        .set({ deletedAt: iso, updatedAt: iso })
        .where(eq(taskSteps.id, id))
        .run();
    }
  });
}

/** Marca o desmarca un paso. */
export function checkStep(db: Db, stepId: string, checked: boolean, now: Date) {
  const iso = now.toISOString();
  db.update(taskSteps)
    .set({ checkedAt: checked ? iso : null, updatedAt: iso })
    .where(eq(taskSteps.id, stepId))
    .run();
}

/** Desmarca todos los pasos de una tarea (al completarla, o a mano). */
export function clearSteps(db: Db, taskId: string, now: Date) {
  const iso = now.toISOString();
  db.update(taskSteps)
    .set({ checkedAt: null, updatedAt: iso })
    .where(
      and(
        eq(taskSteps.taskId, taskId),
        isNull(taskSteps.deletedAt),
        isNotNull(taskSteps.checkedAt),
      ),
    )
    .run();
}

/** Borra (lógicamente) los pasos de una tarea borrada. */
export function removeSteps(db: Db, taskId: string, now: Date) {
  const iso = now.toISOString();
  db.update(taskSteps)
    .set({ deletedAt: iso, updatedAt: iso })
    .where(and(eq(taskSteps.taskId, taskId), isNull(taskSteps.deletedAt)))
    .run();
}

/** Progreso de cada tarea con pasos. */
export function stepProgressByTask(db: Db): Map<string, StepProgress> {
  const rows = db
    .select({ taskId: taskSteps.taskId, checkedAt: taskSteps.checkedAt })
    .from(taskSteps)
    .where(isNull(taskSteps.deletedAt))
    .all();
  const groups = new Map<string, { checkedAt: string | null }[]>();
  for (const r of rows) groups.set(r.taskId, [...(groups.get(r.taskId) ?? []), r]);
  return new Map([...groups].map(([id, steps]) => [id, stepProgress(steps)]));
}
