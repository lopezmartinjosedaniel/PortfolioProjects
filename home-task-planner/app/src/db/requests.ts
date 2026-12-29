import { and, desc, eq, isNull, lte } from 'drizzle-orm';

import { addDays, type ISODate } from '@/domain/dates';
import { expiresAt, pickRequestTarget } from '@/domain/requests';
import { newId } from '@/lib/id';

import { loadAbsences } from './personalRepo';
import { doneOnQuery, lastDoneQuery, lastSkipQuery, roomsQuery, tasksQuery } from './queries';
import { taskRequests, tasks } from './schema';
import { availableMembers, currentLoads, openToHousehold, setAssignee } from './sharing';
import type { Db } from './types';
import { buildTaskViews } from './views';

/**
 * Peticiones de hacer una tarea a otra persona (espec. HU6.5). Mientras espera, la
 * tarea sigue siendo de quien la pidió. Aceptar la pasa a quien la recibe; rechazarla
 * o dejarla caducar (24 h) la deja pendiente del hogar.
 */

export const requestsQuery = (db: Db) =>
  db
    .select()
    .from(taskRequests)
    .where(isNull(taskRequests.deletedAt))
    .orderBy(desc(taskRequests.createdAt));

export function openRequestFor(db: Db, taskId: string) {
  return db
    .select()
    .from(taskRequests)
    .where(
      and(
        eq(taskRequests.taskId, taskId),
        eq(taskRequests.status, 'open'),
        isNull(taskRequests.deletedAt),
      ),
    )
    .get();
}

/** Minutos de lo asignado y pendiente de cada persona en los próximos 7 días. */
export function remainingMinutes(db: Db, today: ISODate): Map<string, number> {
  const views = buildTaskViews({
    tasks: tasksQuery(db).all(),
    rooms: roomsQuery(db).all(),
    lastDone: lastDoneQuery(db).all(),
    skips: lastSkipQuery(db).all(),
    doneToday: doneOnQuery(db, today).all(),
    today,
    absences: loadAbsences(db),
  });
  const horizon = addDays(today, 6);
  const out = new Map<string, number>();
  for (const v of views) {
    if (v.doneTodayId || !v.assignedMemberId || v.due > horizon) continue;
    out.set(v.assignedMemberId, (out.get(v.assignedMemberId) ?? 0) + v.estMinutes);
  }
  return out;
}

/** Persona a la que se pediría la tarea (las que están hoy, sin quien pide), o null. */
export function requestTarget(db: Db, fromMemberId: string, today: ISODate): string | null {
  const remaining = remainingMinutes(db, today);
  const loads = currentLoads(db, today);
  return pickRequestTarget(
    fromMemberId,
    // A quien no tiene móvil no se le pide: no podría responder (la gestiona un admin).
    availableMembers(db, today)
      .filter((m) => m.isMe || m.userId || m.id === fromMemberId)
      .map((m) => ({
        id: m.id,
        remainingMinutes: remaining.get(m.id) ?? 0,
        load: loads.get(m.id) ?? 0,
      })),
  );
}

export type NewRequest = { taskId: string; fromMemberId: string; today: ISODate; now: Date };

/** Pide la tarea a quien toque. Devuelve el id de la petición. */
export function createRequest(db: Db, input: NewRequest): string {
  const task = db.select().from(tasks).where(eq(tasks.id, input.taskId)).get();
  if (!task || task.deletedAt) throw new Error('La tarea no existe');
  if (task.mode === 'joint') throw new Error('Las tareas conjuntas son de todo el hogar');
  if (task.assignedMemberId !== input.fromMemberId) {
    throw new Error('Solo puedes pedir una tarea que te toca a ti');
  }
  if (openRequestFor(db, task.id)) throw new Error('Esta tarea ya está pedida');
  const to = requestTarget(db, input.fromMemberId, input.today);
  if (!to) throw new Error('No hay nadie más en casa a quien pedírsela');
  const id = newId();
  const iso = input.now.toISOString();
  db.insert(taskRequests)
    .values({
      id,
      householdId: task.householdId,
      taskId: task.id,
      fromMemberId: input.fromMemberId,
      toMemberId: to,
      status: 'open',
      expiresAt: expiresAt(input.now),
      createdAt: iso,
      updatedAt: iso,
    })
    .run();
  return id;
}

type Status = 'accepted' | 'declined' | 'expired' | 'cancelled' | 'closed';

/** Cierra una petición abierta con un estado. Devuelve la petición, o null si ya no estaba abierta. */
function resolve(db: Db, id: string, status: Status, now: Date) {
  const r = db.select().from(taskRequests).where(eq(taskRequests.id, id)).get();
  if (!r || r.deletedAt || r.status !== 'open') return null;
  const iso = now.toISOString();
  db.update(taskRequests)
    .set({ status, respondedAt: iso, updatedAt: iso })
    .where(eq(taskRequests.id, id))
    .run();
  return r;
}

/** Acepta: la tarea pasa a quien la recibió, hasta que se complete. */
export function acceptRequest(db: Db, id: string, now: Date) {
  const r = resolve(db, id, 'accepted', now);
  if (r) setAssignee(db, r.taskId, r.toMemberId, now);
}

/** Rechaza: la tarea queda pendiente del hogar, para quien pueda. */
export function declineRequest(db: Db, id: string, now: Date) {
  const r = resolve(db, id, 'declined', now);
  if (r) openToHousehold(db, r.taskId, now);
}

/** Quien la pidió la retira: la tarea sigue siendo suya. */
export function cancelRequest(db: Db, id: string, now: Date) {
  resolve(db, id, 'cancelled', now);
}

/** Al hacerse la tarea, la petición abierta ya no tiene sentido. */
export function closeRequestsForTask(db: Db, taskId: string, now: Date) {
  const open = openRequestFor(db, taskId);
  if (open) resolve(db, open.id, 'closed', now);
}

/** Caduca las peticiones sin respuesta en 24 h: la tarea queda pendiente del hogar. */
export function expireRequests(db: Db, now: Date): number {
  const due = db
    .select({ id: taskRequests.id })
    .from(taskRequests)
    .where(
      and(
        eq(taskRequests.status, 'open'),
        isNull(taskRequests.deletedAt),
        lte(taskRequests.expiresAt, now.toISOString()),
      ),
    )
    .all();
  for (const { id } of due) {
    const r = resolve(db, id, 'expired', now);
    if (r) openToHousehold(db, r.taskId, now);
  }
  return due.length;
}

/** Tareas pendientes del hogar (sin responsable tras una petición). */
export function householdPendingIds(db: Db): string[] {
  return db
    .select({ id: tasks.id })
    .from(tasks)
    .where(and(eq(tasks.openToAll, true), isNull(tasks.deletedAt)))
    .all()
    .map((r) => r.id);
}

/** «La hago yo» (antes «Me la quedo»): una tarea pendiente del hogar pasa a ser mía. */
export function claimTask(db: Db, taskId: string, memberId: string, now: Date) {
  setAssignee(db, taskId, memberId, now);
}

/**
 * «La hago yo» (0.83, lienzo de UX 21): la tarea de otra persona pasa a ser mía solo esta vez
 * (como una reasignación a mano: manda hasta que se haga, LH2) y le queda un aviso en su bandeja
 * (LH3). Devuelve el id del aviso, para deshacer o devolverla; null si la tarea no tenía a nadie
 * (pendiente del hogar, LH6) o no se puede coger.
 */
export function takeTask(db: Db, taskId: string, memberId: string, now: Date): string | null {
  const task = db.select().from(tasks).where(eq(tasks.id, taskId)).get();
  if (!task || task.deletedAt || task.mode === 'joint') return null;
  const previous = task.openToAll ? null : task.assignedMemberId;
  if (previous === memberId) return null;
  const open = openRequestFor(db, taskId);
  if (open) resolve(db, open.id, 'closed', now);
  setAssignee(db, taskId, memberId, now);
  if (!previous) return null;
  const id = newId();
  const iso = now.toISOString();
  db.insert(taskRequests)
    .values({
      id,
      householdId: task.householdId,
      taskId,
      fromMemberId: previous,
      toMemberId: memberId,
      status: 'taken',
      expiresAt: iso,
      respondedAt: iso,
      createdAt: iso,
      updatedAt: iso,
    })
    .run();
  return id;
}

/**
 * Deshacer «La hago yo» o «Devolver a …» (LH5): vuelve a quien la tenía y su aviso desaparece.
 * Si ya se hizo, no hace nada.
 */
export function giveBackTask(db: Db, takenId: string, now: Date): boolean {
  const r = db.select().from(taskRequests).where(eq(taskRequests.id, takenId)).get();
  if (!r || r.deletedAt || r.status !== 'taken') return false;
  const task = db.select().from(tasks).where(eq(tasks.id, r.taskId)).get();
  if (!task || task.assignedMemberId !== r.toMemberId) return false;
  const iso = now.toISOString();
  db.update(taskRequests)
    .set({ deletedAt: iso, updatedAt: iso })
    .where(eq(taskRequests.id, takenId))
    .run();
  setAssignee(db, r.taskId, r.fromMemberId, now);
  return true;
}
