import { and, asc, eq, isNull, max } from 'drizzle-orm';

import type { ISODate } from '@/domain/dates';

import {
  completionMembers,
  completions,
  rooms,
  routines,
  routineTasks,
  taskReminders,
  tasks,
} from './schema';
import type { Db } from './types';

/** Consultas que la UI observa con `useLiveQuery`. */
export const roomsQuery = (db: Db) =>
  db
    .select()
    .from(rooms)
    .where(isNull(rooms.deletedAt))
    .orderBy(asc(rooms.sortOrder), asc(rooms.name));

export const tasksQuery = (db: Db) =>
  db.select().from(tasks).where(isNull(tasks.deletedAt)).orderBy(asc(tasks.title));

export const lastDoneQuery = (db: Db) =>
  db
    .select({ taskId: completions.taskId, lastDone: max(completions.doneOn) })
    .from(completions)
    .where(isNull(completions.deletedAt))
    .groupBy(completions.taskId);

export const doneOnQuery = (db: Db, day: ISODate) =>
  db
    .select({
      id: completions.id,
      taskId: completions.taskId,
      memberId: completionMembers.memberId,
    })
    .from(completions)
    .leftJoin(completionMembers, eq(completionMembers.completionId, completions.id))
    .where(and(eq(completions.doneOn, day), isNull(completions.deletedAt)));

export const remindersQuery = (db: Db) =>
  db.select().from(taskReminders).where(isNull(taskReminders.deletedAt));

export const routinesQuery = (db: Db) =>
  db
    .select()
    .from(routines)
    .where(isNull(routines.deletedAt))
    .orderBy(asc(routines.timeMinutes), asc(routines.name));

/** Tareas de las rutinas (sin las tareas borradas), en orden. */
export const routineTasksQuery = (db: Db) =>
  db
    .select({ routineId: routineTasks.routineId, taskId: routineTasks.taskId })
    .from(routineTasks)
    .innerJoin(tasks, eq(tasks.id, routineTasks.taskId))
    .where(and(isNull(routineTasks.deletedAt), isNull(tasks.deletedAt)))
    .orderBy(asc(routineTasks.routineId), asc(routineTasks.position));
