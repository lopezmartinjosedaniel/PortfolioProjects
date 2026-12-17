import { and, eq, isNull } from 'drizzle-orm';

import type { ISODate } from '@/domain/dates';
import { dueDate } from '@/domain/schedule';
import { overrideFor } from '@/domain/weekPlan';

import { loadAbsences } from './personalRepo';
import { completions, planOverrides, tasks } from './schema';
import type { Db } from './types';

type TaskRow = typeof tasks.$inferSelect;

/** Cambios a mano del reparto (sin borrar), de una tarea o de todas. */
export function activeOverrides(db: Db, taskId?: string) {
  const rows = db
    .select()
    .from(planOverrides)
    .where(
      taskId
        ? and(isNull(planOverrides.deletedAt), eq(planOverrides.taskId, taskId))
        : isNull(planOverrides.deletedAt),
    )
    .all();
  return rows;
}

/** Próxima vez que toca la tarea (null en las puntuales sin fecha). */
export function taskDue(db: Db, task: TaskRow): ISODate | null {
  if (task.oneOff && !task.pinnedDate) return null;
  const done = db
    .select({ doneOn: completions.doneOn })
    .from(completions)
    .where(and(eq(completions.taskId, task.id), isNull(completions.deletedAt)))
    .all()
    .reduce<string | null>((max, c) => (max === null || c.doneOn > max ? c.doneOn : max), null);
  const vacations = loadAbsences(db).filter((a) => a.memberId === null);
  return dueDate(
    {
      frequencyDays: task.frequencyDays,
      lastDone: done,
      pinnedDate: task.pinnedDate,
      postponedUntil: task.postponedUntil,
    },
    task.startDate,
    vacations,
  );
}

/** Persona elegida a mano en el reparto para la próxima vez de esta tarea, si la hay. */
export function plannedOverride(db: Db, task: TaskRow) {
  if (task.mode === 'joint') return null;
  const due = taskDue(db, task);
  if (!due) return null;
  return overrideFor(activeOverrides(db, task.id), due, task.frequencyDays);
}
