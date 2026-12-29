import { and, asc, eq, gte, isNull, lte, max } from 'drizzle-orm';

import type { ISODate } from '@/domain/dates';

import {
  completionMembers,
  completions,
  rooms,
  routines,
  routineTasks,
  taskReminders,
  tasks,
  taskSkips,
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
    .select({
      taskId: completions.taskId,
      lastDone: max(completions.doneOn),
      lastCompletedAt: max(completions.completedAt),
    })
    .from(completions)
    .where(isNull(completions.deletedAt))
    .groupBy(completions.taskId);

/** Último día que se quitó cada tarea de hoy (0.44): cuenta como punto de partida. */
export const lastSkipQuery = (db: Db) =>
  db
    .select({ taskId: taskSkips.taskId, day: max(taskSkips.day) })
    .from(taskSkips)
    .where(isNull(taskSkips.deletedAt))
    .groupBy(taskSkips.taskId);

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

/** Días en que se hizo algo, de todo el historial (rachas de Estadísticas, D8). */
export const doneDaysQuery = (db: Db) =>
  db
    .selectDistinct({ doneOn: completions.doneOn })
    .from(completions)
    .where(isNull(completions.deletedAt));

/** Registros hechos entre dos días, con la tarea, la habitación y quién (una fila por persona). */
export const historyQuery = (db: Db, from: ISODate, to: ISODate) =>
  db
    .select({
      id: completions.id,
      taskId: completions.taskId,
      title: tasks.title,
      roomName: rooms.name,
      intensity: tasks.intensity,
      doneOn: completions.doneOn,
      completedAt: completions.completedAt,
      minutes: completions.minutes,
      timed: completions.timed,
      isJoint: completions.isJoint,
      memberId: completionMembers.memberId,
    })
    .from(completions)
    .innerJoin(tasks, eq(tasks.id, completions.taskId))
    .innerJoin(rooms, eq(rooms.id, tasks.roomId))
    .leftJoin(completionMembers, eq(completionMembers.completionId, completions.id))
    .where(
      and(
        isNull(completions.deletedAt),
        gte(completions.doneOn, from),
        lte(completions.doneOn, to),
      ),
    )
    .orderBy(asc(completions.completedAt));
