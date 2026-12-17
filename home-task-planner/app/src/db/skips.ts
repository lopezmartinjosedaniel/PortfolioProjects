import { and, desc, eq, gte, isNull, lte } from 'drizzle-orm';

import type { ISODate } from '@/domain/dates';
import { isSkipReason, SKIP_NOTE_MAX, type SkipReason, type SkipRecord } from '@/domain/skips';
import { newId } from '@/lib/id';

import { loadAbsences } from './personalRepo';
import { doneOnQuery, lastDoneQuery, lastSkipQuery, roomsQuery, tasksQuery } from './queries';
import { tasks, taskSkips } from './schema';
import type { Db } from './types';
import { buildTaskViews } from './views';

/** Lo que había en la tarea antes de quitarla de hoy, para deshacer. */
export type SkipUndo = {
  id: string;
  taskId: string;
  pinnedDate: string | null;
  pinnedMinutes: number | null;
  postponedUntil: string | null;
};

/**
 * Quita una tarea de hoy con un motivo (0.44). No cuenta como hecha: la siguiente vez se cuenta
 * desde hoy (views.ts). Se quita también lo planificado o aplazado para hoy, que mandaría.
 */
export function skipTask(
  db: Db,
  input: {
    taskId: string;
    memberId: string;
    today: ISODate;
    due: ISODate;
    reason: SkipReason;
    note?: string | null;
    now: Date;
  },
): SkipUndo {
  const task = db.select().from(tasks).where(eq(tasks.id, input.taskId)).get();
  if (!task || task.deletedAt) throw new Error('La tarea no existe');
  if (task.oneOff === true) throw new Error('Una tarea de una vez no tiene siguiente vez');
  if (!isSkipReason(input.reason)) throw new Error('Motivo no válido');
  const note = input.reason === 'other' ? (input.note ?? '').trim().slice(0, SKIP_NOTE_MAX) : '';
  const id = newId();
  const iso = input.now.toISOString();
  db.transaction((tx) => {
    tx.insert(taskSkips)
      .values({
        id,
        householdId: task.householdId,
        taskId: task.id,
        memberId: input.memberId,
        day: input.today,
        due: input.due,
        reason: input.reason,
        note: note || null,
        createdAt: iso,
        updatedAt: iso,
      })
      .run();
    tx.update(tasks)
      .set({ postponedUntil: null, pinnedDate: null, pinnedMinutes: null, updatedAt: iso })
      .where(eq(tasks.id, task.id))
      .run();
  });
  return {
    id,
    taskId: task.id,
    pinnedDate: task.pinnedDate,
    pinnedMinutes: task.pinnedMinutes,
    postponedUntil: task.postponedUntil,
  };
}

/** Deshace «Eliminar tarea»: la vuelve a poner hoy como estaba. */
export function undoSkip(db: Db, undo: SkipUndo, now: Date) {
  const iso = now.toISOString();
  db.transaction((tx) => {
    tx.update(taskSkips)
      .set({ deletedAt: iso, updatedAt: iso })
      .where(eq(taskSkips.id, undo.id))
      .run();
    tx.update(tasks)
      .set({
        postponedUntil: undo.postponedUntil,
        pinnedDate: undo.pinnedDate,
        pinnedMinutes: undo.pinnedMinutes,
        updatedAt: iso,
      })
      .where(eq(tasks.id, undo.taskId))
      .run();
  });
}

/** Consulta de lo quitado entre dos días (incluidos), con el nombre de la tarea. */
export const skipsBetweenQuery = (db: Db, from: ISODate, to: ISODate) =>
  db
    .select({
      taskId: taskSkips.taskId,
      title: tasks.title,
      reason: taskSkips.reason,
      note: taskSkips.note,
      day: taskSkips.day,
    })
    .from(taskSkips)
    .innerJoin(tasks, eq(tasks.id, taskSkips.taskId))
    .where(and(isNull(taskSkips.deletedAt), gte(taskSkips.day, from), lte(taskSkips.day, to)))
    .orderBy(desc(taskSkips.day));

type SkipRow = { taskId: string; title: string; reason: string; note: string | null; day: string };

/** Solo las filas con un motivo conocido. */
export const asSkipRecords = (rows: SkipRow[]): (SkipRecord & { day: ISODate })[] =>
  rows.filter((r): r is SkipRow & { reason: SkipReason } => isSkipReason(r.reason));

export function skipsBetween(db: Db, from: ISODate, to: ISODate) {
  return asSkipRecords(skipsBetweenQuery(db, from, to).all());
}

/** Cuándo vuelve a tocar una tarea (tras quitarla de hoy, su siguiente vez). */
export function nextDueOf(db: Db, taskId: string, today: ISODate): ISODate | null {
  const view = buildTaskViews({
    tasks: tasksQuery(db).all(),
    rooms: roomsQuery(db).all(),
    lastDone: lastDoneQuery(db).all(),
    skips: lastSkipQuery(db).all(),
    doneToday: doneOnQuery(db, today).all(),
    today,
    absences: loadAbsences(db),
  }).find((v) => v.id === taskId);
  return view ? view.due : null;
}
