import { and, eq, gte, isNull } from 'drizzle-orm';

import { addDays, type ISODate } from '@/domain/dates';
import { LOAD_WINDOW_DAYS, memberLoads, pickAssignee, type LoadRecord } from '@/domain/rotation';

import { completionMembers, completions, members, tasks } from './schema';
import type { Db } from './types';

export type TaskMode = 'rotating' | 'fixed' | 'joint';

/** Personas del hogar (sin las que salieron), por orden de entrada. */
export function activeMembers(db: Db) {
  return db
    .select()
    .from(members)
    .where(isNull(members.deletedAt))
    .orderBy(members.createdAt, members.id)
    .all();
}

/** Registros de los últimos 14 días con quién los hizo, para calcular la carga. */
export function loadRecords(db: Db, today: ISODate): LoadRecord[] {
  const from = addDays(today, -(LOAD_WINDOW_DAYS - 1));
  const rows = db
    .select({
      id: completions.id,
      doneOn: completions.doneOn,
      minutes: completions.minutes,
      intensity: tasks.intensity,
      memberId: completionMembers.memberId,
    })
    .from(completions)
    .innerJoin(tasks, eq(tasks.id, completions.taskId))
    .innerJoin(completionMembers, eq(completionMembers.completionId, completions.id))
    .where(and(isNull(completions.deletedAt), gte(completions.doneOn, from)))
    .all();
  const byId = new Map<string, LoadRecord>();
  for (const r of rows) {
    const rec = byId.get(r.id) ?? {
      doneOn: r.doneOn,
      minutes: r.minutes,
      intensity: r.intensity as 1 | 2 | 3,
      memberIds: [],
    };
    rec.memberIds.push(r.memberId);
    byId.set(r.id, rec);
  }
  return [...byId.values()];
}

/** Carga de 14 días de cada persona activa. */
export function currentLoads(db: Db, today: ISODate) {
  const people = activeMembers(db);
  return memberLoads(
    people.map((m) => ({ id: m.id, joinedOn: m.createdAt.slice(0, 10) })),
    loadRecords(db, today),
    today,
  );
}

/** Último día en que cada persona hizo una tarea. */
function lastDoneBy(db: Db, taskId: string): Map<string, ISODate> {
  const rows = db
    .select({ memberId: completionMembers.memberId, doneOn: completions.doneOn })
    .from(completions)
    .innerJoin(completionMembers, eq(completionMembers.completionId, completions.id))
    .where(and(eq(completions.taskId, taskId), isNull(completions.deletedAt)))
    .all();
  const out = new Map<string, ISODate>();
  for (const r of rows) {
    if ((out.get(r.memberId) ?? '') < r.doneOn) out.set(r.memberId, r.doneOn);
  }
  return out;
}

/** Responsable que le corresponde a una tarea según su modo (null en las conjuntas). */
function computeAssignee(
  db: Db,
  task: typeof tasks.$inferSelect,
  activeIds: string[],
  loads: Map<string, number>,
): string | null {
  if (task.mode === 'joint') return null;
  if (task.mode === 'fixed' && task.fixedMemberId && activeIds.includes(task.fixedMemberId)) {
    return task.fixedMemberId;
  }
  return pickAssignee(activeIds, loads, lastDoneBy(db, task.id));
}

function setAssigned(db: Db, taskId: string, memberId: string | null, now: Date) {
  db.update(tasks)
    .set({ assignedMemberId: memberId, updatedAt: now.toISOString() })
    .where(eq(tasks.id, taskId))
    .run();
}

/** Vuelve a asignar una tarea (tras completarla o cambiar su modo). */
export function reassignTask(db: Db, taskId: string, today: ISODate, now: Date) {
  const task = db.select().from(tasks).where(eq(tasks.id, taskId)).get();
  if (!task || task.deletedAt) return;
  const activeIds = activeMembers(db).map((m) => m.id);
  const next = computeAssignee(db, task, activeIds, currentLoads(db, today));
  if (next !== task.assignedMemberId) setAssigned(db, taskId, next, now);
}

/**
 * Asigna las tareas que no tienen responsable válido (nuevas, de alguien que salió del
 * hogar o con el modo cambiado). No toca las que ya tienen uno: la rotación cambia al completar.
 */
export function assignPending(db: Db, today: ISODate, now: Date): number {
  const activeIds = activeMembers(db).map((m) => m.id);
  if (activeIds.length === 0) return 0;
  const loads = currentLoads(db, today);
  let changed = 0;
  const rows = db.select().from(tasks).where(isNull(tasks.deletedAt)).all();
  for (const task of rows) {
    const valid =
      task.mode === 'joint'
        ? task.assignedMemberId === null
        : task.assignedMemberId !== null &&
          activeIds.includes(task.assignedMemberId) &&
          (task.mode !== 'fixed' ||
            !task.fixedMemberId ||
            !activeIds.includes(task.fixedMemberId) ||
            task.assignedMemberId === task.fixedMemberId);
    if (valid) continue;
    const next = computeAssignee(db, task, activeIds, loads);
    if (next !== task.assignedMemberId) {
      setAssigned(db, task.id, next, now);
      changed++;
    }
  }
  return changed;
}

/** Reasignar a mano una tarea (espec. M6): manda hasta que se complete. */
export function setAssignee(db: Db, taskId: string, memberId: string, now: Date) {
  setAssigned(db, taskId, memberId, now);
}

/** Cambia el modo de reparto de una tarea y la reasigna. */
export function setTaskMode(
  db: Db,
  taskId: string,
  mode: TaskMode,
  fixedMemberId: string | null,
  today: ISODate,
  now: Date,
) {
  db.update(tasks)
    .set({
      mode,
      fixedMemberId: mode === 'fixed' ? fixedMemberId : null,
      updatedAt: now.toISOString(),
    })
    .where(eq(tasks.id, taskId))
    .run();
  reassignTask(db, taskId, today, now);
}

/**
 * Saca a una persona del hogar. Su historial se conserva; sus tareas fijas pasan a
 * rotar y las que tenía asignadas se reparten de nuevo.
 */
export function removeMember(db: Db, memberId: string, today: ISODate, now: Date) {
  const iso = now.toISOString();
  db.transaction((tx) => {
    tx.update(members)
      .set({ deletedAt: iso, updatedAt: iso })
      .where(eq(members.id, memberId))
      .run();
    tx.update(tasks)
      .set({ mode: 'rotating', fixedMemberId: null, updatedAt: iso })
      .where(and(eq(tasks.fixedMemberId, memberId), isNull(tasks.deletedAt)))
      .run();
  });
  assignPending(db, today, now);
}

/** Ids de las personas que participan en una conjunta (todas las activas). */
export function jointParticipants(db: Db): string[] {
  return activeMembers(db).map((m) => m.id);
}
