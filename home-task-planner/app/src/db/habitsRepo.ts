import { and, asc, eq, isNotNull, isNull } from 'drizzle-orm';

import type { DayMinutes, DaysMask } from '@/domain/time';
import { newId } from '@/lib/id';

import { activeTimer, members, routines, routineTasks, taskReminders, tasks } from './schema';
import { notifyTimerChanged } from './timerStore';
import type { Db } from './types';

const stamp = (now: Date) => {
  const iso = now.toISOString();
  return { createdAt: iso, updatedAt: iso };
};

function checkMinutes(minutes: DayMinutes | null) {
  if (minutes !== null && !(Number.isInteger(minutes) && minutes >= 0 && minutes < 1440)) {
    throw new RangeError('Hora no válida');
  }
}

// ── Avisos ──────────────────────────────────────────────────────────────

/** Hora de aviso por defecto de una persona (null = sin aviso salvo hora propia). */
export function setDefaultReminder(
  db: Db,
  memberId: string,
  minutes: DayMinutes | null,
  now: Date,
) {
  checkMinutes(minutes);
  db.update(members)
    .set({ defaultReminderMinutes: minutes, updatedAt: now.toISOString() })
    .where(eq(members.id, memberId))
    .run();
}

export function getTaskReminder(db: Db, taskId: string, memberId: string) {
  return (
    db
      .select()
      .from(taskReminders)
      .where(
        and(
          eq(taskReminders.taskId, taskId),
          eq(taskReminders.memberId, memberId),
          isNull(taskReminders.deletedAt),
        ),
      )
      .get() ?? null
  );
}

/** Fija (o quita, con null) la hora de aviso de una tarea para una persona. */
export function setTaskReminder(
  db: Db,
  input: { taskId: string; memberId: string; minutes: DayMinutes | null; now: Date },
) {
  checkMinutes(input.minutes);
  const iso = input.now.toISOString();
  const existing = getTaskReminder(db, input.taskId, input.memberId);
  if (input.minutes === null) {
    if (existing) {
      db.update(taskReminders)
        .set({ deletedAt: iso, updatedAt: iso })
        .where(eq(taskReminders.id, existing.id))
        .run();
    }
    return;
  }
  if (existing) {
    db.update(taskReminders)
      .set({ timeMinutes: input.minutes, updatedAt: iso })
      .where(eq(taskReminders.id, existing.id))
      .run();
    return;
  }
  const task = db.select().from(tasks).where(eq(tasks.id, input.taskId)).get();
  if (!task) throw new Error('La tarea no existe');
  db.insert(taskReminders)
    .values({
      id: newId(),
      householdId: task.householdId,
      taskId: input.taskId,
      memberId: input.memberId,
      timeMinutes: input.minutes,
      ...stamp(input.now),
    })
    .run();
}

// ── Rutinas ─────────────────────────────────────────────────────────────

export type RoutineInput = {
  name: string;
  timeMinutes: DayMinutes | null;
  daysMask: DaysMask;
  ownerMemberId: string | null;
  /** Tareas en el orden en que se recorren. */
  taskIds: string[];
};

function validateRoutine(input: Partial<RoutineInput>) {
  if (input.name !== undefined && !input.name.trim()) {
    throw new Error('La rutina necesita un nombre');
  }
  if (input.timeMinutes !== undefined) checkMinutes(input.timeMinutes);
  if (input.daysMask !== undefined && (input.daysMask < 1 || input.daysMask > 127)) {
    throw new RangeError('Elige al menos un día');
  }
}

function replaceRoutineTasks(
  db: Db,
  householdId: string,
  routineId: string,
  taskIds: string[],
  now: Date,
) {
  const iso = now.toISOString();
  db.update(routineTasks)
    .set({ deletedAt: iso, updatedAt: iso })
    .where(and(eq(routineTasks.routineId, routineId), isNull(routineTasks.deletedAt)))
    .run();
  [...new Set(taskIds)].forEach((taskId, position) => {
    db.insert(routineTasks)
      .values({ id: newId(), householdId, routineId, taskId, position, ...stamp(now) })
      .run();
  });
}

export function createRoutine(db: Db, householdId: string, input: RoutineInput, now: Date) {
  validateRoutine(input);
  const id = newId();
  db.transaction((tx) => {
    tx.insert(routines)
      .values({
        id,
        householdId,
        name: input.name.trim(),
        timeMinutes: input.timeMinutes,
        daysMask: input.daysMask,
        ownerMemberId: input.ownerMemberId,
        enabled: true,
        ...stamp(now),
      })
      .run();
    replaceRoutineTasks(tx as unknown as Db, householdId, id, input.taskIds, now);
  });
  return id;
}

export function updateRoutine(
  db: Db,
  routineId: string,
  patch: Partial<RoutineInput> & { enabled?: boolean },
  now: Date,
) {
  validateRoutine(patch);
  const routine = db.select().from(routines).where(eq(routines.id, routineId)).get();
  if (!routine || routine.deletedAt) throw new Error('La rutina no existe');
  const { taskIds, ...fields } = patch;
  db.transaction((tx) => {
    tx.update(routines)
      .set({
        ...fields,
        ...(fields.name !== undefined ? { name: fields.name.trim() } : {}),
        updatedAt: now.toISOString(),
      })
      .where(eq(routines.id, routineId))
      .run();
    if (taskIds) {
      replaceRoutineTasks(tx as unknown as Db, routine.householdId, routineId, taskIds, now);
    }
  });
}

export function deleteRoutine(db: Db, routineId: string, now: Date) {
  const iso = now.toISOString();
  db.transaction((tx) => {
    tx.update(routineTasks)
      .set({ deletedAt: iso, updatedAt: iso })
      .where(and(eq(routineTasks.routineId, routineId), isNull(routineTasks.deletedAt)))
      .run();
    tx.update(routines)
      .set({ deletedAt: iso, updatedAt: iso })
      .where(eq(routines.id, routineId))
      .run();
  });
}

/** Ids de las tareas (vivas) de una rutina, en orden. */
export function routineTaskIds(db: Db, routineId: string): string[] {
  return db
    .select({ taskId: routineTasks.taskId })
    .from(routineTasks)
    .innerJoin(tasks, eq(tasks.id, routineTasks.taskId))
    .where(
      and(
        eq(routineTasks.routineId, routineId),
        isNull(routineTasks.deletedAt),
        isNull(tasks.deletedAt),
      ),
    )
    .orderBy(asc(routineTasks.position))
    .all()
    .map((r) => r.taskId);
}

// ── Temporizador ────────────────────────────────────────────────────────

export function getActiveTimer(db: Db) {
  return db.select().from(activeTimer).limit(1).get() ?? null;
}

/** Empieza a cronometrar una tarea. Sustituye al temporizador anterior, si lo había. */
export function startTimer(
  db: Db,
  input: { memberId: string; taskId: string; routineId?: string | null; now: Date },
) {
  db.transaction((tx) => {
    tx.delete(activeTimer).where(isNotNull(activeTimer.id)).run();
    tx.insert(activeTimer)
      .values({
        id: newId(),
        memberId: input.memberId,
        taskId: input.taskId,
        routineId: input.routineId ?? null,
        startedAt: input.now.getTime(),
        pausedAt: null,
        pausedMs: 0,
      })
      .run();
  });
  notifyTimerChanged();
}

export function pauseTimer(db: Db, now: Date) {
  const t = getActiveTimer(db);
  if (!t || t.pausedAt !== null) return;
  db.update(activeTimer).set({ pausedAt: now.getTime() }).where(eq(activeTimer.id, t.id)).run();
  notifyTimerChanged();
}

export function resumeTimer(db: Db, now: Date) {
  const t = getActiveTimer(db);
  if (!t || t.pausedAt === null) return;
  db.update(activeTimer)
    .set({ pausedAt: null, pausedMs: t.pausedMs + Math.max(0, now.getTime() - t.pausedAt) })
    .where(eq(activeTimer.id, t.id))
    .run();
  notifyTimerChanged();
}

export function clearTimer(db: Db) {
  // Con WHERE para que SQLite no use el borrado rápido, que no avisa de cambios.
  db.delete(activeTimer).where(isNotNull(activeTimer.id)).run();
  notifyTimerChanged();
}

/**
 * Ocultar (o enseñar) el día de mi última conexión (0.89, QA3.5). Al ocultarlo se borra; el
 * servidor tampoco lo vuelve a apuntar.
 */
export function setSeenHidden(db: Db, memberId: string, hidden: boolean, now: Date) {
  db.update(members)
    .set({ seenHidden: hidden, ...(hidden ? { seenOn: null } : {}), updatedAt: now.toISOString() })
    .where(eq(members.id, memberId))
    .run();
}
