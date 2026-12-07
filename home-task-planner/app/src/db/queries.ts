import { and, asc, eq, isNull, max } from 'drizzle-orm';

import type { ISODate } from '@/domain/dates';

import { completions, rooms, tasks } from './schema';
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
    .select({ id: completions.id, taskId: completions.taskId })
    .from(completions)
    .where(and(eq(completions.doneOn, day), isNull(completions.deletedAt)));
