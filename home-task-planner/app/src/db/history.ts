import { and, desc, eq, isNull } from 'drizzle-orm';

import { parseISODate, type ISODate } from '@/domain/dates';
import { newId } from '@/lib/id';

import { refreshEstimate, taskMinutes, undoCompletion } from './repo';
import { closeRequestsForTask } from './requests';
import { completionMembers, completions, tasks } from './schema';
import { reassignTask } from './sharing';
import type { Db } from './types';

/**
 * Corregir días pasados desde el calendario (espec. HU12.1): borrar un registro,
 * cambiar quién lo hizo o los minutos, y apuntar algo que se hizo y no se marcó.
 *
 * Solo el registro más reciente de una tarea manda sobre su estado (aplazamiento,
 * fecha fijada, responsable): tocar uno antiguo cambia el historial y la próxima
 * fecha, pero no deshace lo que pasó después.
 */

function latestLive(db: Db, taskId: string) {
  return db
    .select()
    .from(completions)
    .where(and(eq(completions.taskId, taskId), isNull(completions.deletedAt)))
    .orderBy(desc(completions.doneOn), desc(completions.completedAt))
    .limit(1)
    .get();
}

function membersOf(db: Db, completionId: string): string[] {
  return db
    .select({ id: completionMembers.memberId })
    .from(completionMembers)
    .where(eq(completionMembers.completionId, completionId))
    .all()
    .map((r) => r.id);
}

/** Hora del registro: ahora si es hoy; si es un día pasado, a mediodía de ese día. */
function completedAtFor(day: ISODate, today: ISODate, now: Date): string {
  if (day === today) return now.toISOString();
  const d = parseISODate(day);
  d.setHours(12, 0, 0, 0);
  return d.toISOString();
}

/** Borra un registro. Si era el último de la tarea, es como «Deshacer». */
export function deleteCompletion(db: Db, completionId: string, now: Date) {
  const c = db.select().from(completions).where(eq(completions.id, completionId)).get();
  if (!c || c.deletedAt) return;
  if (latestLive(db, c.taskId)?.id === c.id) {
    undoCompletion(db, c.id, now);
    return;
  }
  const iso = now.toISOString();
  db.update(completions)
    .set({ deletedAt: iso, updatedAt: iso })
    .where(eq(completions.id, c.id))
    .run();
  if (c.timed) refreshEstimate(db, c.taskId);
}

export type LogInput = {
  taskId: string;
  day: ISODate;
  /** Quién la hizo; con varias personas cuenta como conjunta. */
  memberIds: string[];
  /** Minutos escritos a mano; sin ellos, la duración estimada. */
  minutes?: number;
  today: ISODate;
  now: Date;
};

function checkInput(day: ISODate, today: ISODate, memberIds: string[], minutes?: number) {
  if (day > today) throw new RangeError('Solo se puede apuntar hasta hoy');
  if (memberIds.length === 0) throw new Error('Elige quién la hizo');
  if (minutes !== undefined && !(minutes >= 1 && minutes <= 24 * 60)) {
    throw new RangeError('Los minutos deben estar entre 1 y 1440');
  }
}

/** Apunta una tarea hecha un día (hoy o antes) que no se marcó. Devuelve el id. */
export function logCompletion(db: Db, input: LogInput): string {
  const { taskId, day, today, now } = input;
  const memberIds = [...new Set(input.memberIds)];
  checkInput(day, today, memberIds, input.minutes);
  const task = db.select().from(tasks).where(eq(tasks.id, taskId)).get();
  if (!task || task.deletedAt) throw new Error('La tarea no existe');
  const latest = latestLive(db, taskId);
  // Pasa a ser la última vez que se hizo: la tarea sigue desde ahí, como al marcarla.
  const newest = !latest || latest.doneOn <= day;
  const id = newId();
  const iso = now.toISOString();
  db.transaction((tx) => {
    tx.insert(completions)
      .values({
        id,
        householdId: task.householdId,
        taskId,
        doneOn: day,
        completedAt: completedAtFor(day, today, now),
        minutes: input.minutes ?? taskMinutes(db, task),
        timed: input.minutes !== undefined,
        isJoint: task.mode === 'joint' || memberIds.length > 1,
        prevPostponedUntil: task.postponedUntil,
        prevPinnedDate: task.pinnedDate,
        prevPinnedMinutes: task.pinnedMinutes,
        prevAssignedMemberId: task.assignedMemberId,
        createdAt: iso,
        updatedAt: iso,
      })
      .run();
    for (const memberId of memberIds) {
      tx.insert(completionMembers).values({ completionId: id, memberId }).run();
    }
    if (newest) {
      // Un plan para más adelante se mantiene; uno para ese día o antes ya está cumplido.
      const keepPin = task.pinnedDate !== null && task.pinnedDate > day;
      tx.update(tasks)
        .set({
          postponedUntil: null,
          ...(keepPin ? {} : { pinnedDate: null, pinnedMinutes: null }),
          updatedAt: iso,
        })
        .where(eq(tasks.id, taskId))
        .run();
    }
  });
  if (input.minutes !== undefined) refreshEstimate(db, taskId);
  if (newest) {
    closeRequestsForTask(db, taskId, now);
    reassignTask(db, taskId, today, now);
  }
  return id;
}

/**
 * Cambia quién la hizo o los minutos de un registro. Las personas de un registro no se
 * editan en el servidor (solo se añaden), así que se sustituye por uno nuevo igual.
 */
export function changeCompletion(
  db: Db,
  completionId: string,
  change: { memberIds: string[]; minutes: number },
  today: ISODate,
  now: Date,
): string {
  const c = db.select().from(completions).where(eq(completions.id, completionId)).get();
  if (!c || c.deletedAt) throw new Error('El registro ya no existe');
  const memberIds = [...new Set(change.memberIds)];
  checkInput(c.doneOn, today, memberIds, change.minutes);
  const task = db.select().from(tasks).where(eq(tasks.id, c.taskId)).get();
  const sameMembers =
    memberIds.length === membersOf(db, c.id).length &&
    membersOf(db, c.id).every((m) => memberIds.includes(m));
  if (sameMembers && change.minutes === c.minutes) return c.id;
  const iso = now.toISOString();
  const id = newId();
  const minutesChanged = change.minutes !== c.minutes;
  db.transaction((tx) => {
    tx.update(completions)
      .set({ deletedAt: iso, updatedAt: iso })
      .where(eq(completions.id, c.id))
      .run();
    tx.insert(completions)
      .values({
        ...c,
        id,
        minutes: change.minutes,
        // Minutos corregidos a mano cuentan como medidos para la duración estimada.
        timed: c.timed || minutesChanged,
        isJoint: task?.mode === 'joint' || memberIds.length > 1,
        createdAt: iso,
        updatedAt: iso,
        serverUpdatedAt: null,
        deletedAt: null,
      })
      .run();
    for (const memberId of memberIds) {
      tx.insert(completionMembers).values({ completionId: id, memberId }).run();
    }
  });
  if (minutesChanged || c.timed) refreshEstimate(db, c.taskId);
  return id;
}

/** Cambia solo quién la hizo (0.37.0): mismos minutos. Devuelve el id del registro nuevo. */
export function changeDoneBy(
  db: Db,
  completionId: string,
  memberIds: string[],
  today: ISODate,
  now: Date,
): string {
  const c = db.select().from(completions).where(eq(completions.id, completionId)).get();
  if (!c || c.deletedAt) throw new Error('El registro ya no existe');
  return changeCompletion(db, completionId, { memberIds, minutes: c.minutes }, today, now);
}
