import { and, desc, eq, gte, isNotNull, isNull } from 'drizzle-orm';

import { diffDays, toISODate, type ISODate } from '@/domain/dates';

import { rooms, tasks, taskSteps } from './schema';
import type { Db } from './types';

/** «Eliminadas hace poco» (0.92, QB2): lo eliminado se puede recuperar durante 30 días. */
export const TRASH_DAYS = 30;

export type TrashItem =
  | {
      kind: 'task';
      id: string;
      title: string;
      roomName: string | null;
      deletedAt: string;
      deletedBy: string | null;
    }
  | {
      kind: 'room';
      id: string;
      title: string;
      taskCount: number;
      deletedAt: string;
      deletedBy: string | null;
    };

/** Desde cuándo se puede recuperar (ISO), contando 30 días hacia atrás desde `now`. */
export function trashSince(now: Date): string {
  return new Date(now.getTime() - TRASH_DAYS * 86_400_000).toISOString();
}

/**
 * Lo eliminado en los últimos 30 días, lo más reciente primero. Las tareas que se fueron con su
 * habitación no salen sueltas: vuelven al recuperar la habitación.
 */
export function recentlyDeleted(db: Db, now: Date): TrashItem[] {
  const since = trashSince(now);
  const deletedRooms = db
    .select()
    .from(rooms)
    .where(and(isNotNull(rooms.deletedAt), gte(rooms.deletedAt, since)))
    .all();
  const roomRows = db
    .select({ id: rooms.id, name: rooms.name, deletedAt: rooms.deletedAt })
    .from(rooms)
    .all();
  const roomById = new Map(roomRows.map((r) => [r.id, r]));
  const deletedTasks = db
    .select()
    .from(tasks)
    .where(and(isNotNull(tasks.deletedAt), gte(tasks.deletedAt, since)))
    .orderBy(desc(tasks.deletedAt))
    .all();
  const items: TrashItem[] = [];
  for (const r of deletedRooms) {
    items.push({
      kind: 'room',
      id: r.id,
      title: r.name,
      taskCount: deletedTasks.filter((t) => t.roomId === r.id && t.deletedAt === r.deletedAt)
        .length,
      deletedAt: r.deletedAt!,
      deletedBy: r.deletedBy ?? null,
    });
  }
  for (const t of deletedTasks) {
    const room = roomById.get(t.roomId);
    // Se fue con su habitación (misma hora): va dentro de ella.
    if (room?.deletedAt && room.deletedAt === t.deletedAt) continue;
    items.push({
      kind: 'task',
      id: t.id,
      title: t.title,
      roomName: room && !room.deletedAt ? room.name : null,
      deletedAt: t.deletedAt!,
      deletedBy: t.deletedBy ?? null,
    });
  }
  return items.sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
}

/** Una habitación de la casa que no esté eliminada (para una tarea cuya habitación ya no está). */
function anyRoom(db: Db): string | null {
  return (
    db
      .select({ id: rooms.id })
      .from(rooms)
      .where(isNull(rooms.deletedAt))
      .orderBy(rooms.sortOrder)
      .get()?.id ?? null
  );
}

/**
 * Recupera una tarea eliminada, con sus pasos. Si su habitación ya no está, va a otra. Con
 * `chained` (lo que devolvió deleteTask), las que iban detrás vuelven a encadenarse.
 */
export function restoreTask(
  db: Db,
  taskId: string,
  now: Date,
  chained: { id: string; afterDays: number | null }[] = [],
): boolean {
  const task = db.select().from(tasks).where(eq(tasks.id, taskId)).get();
  if (!task?.deletedAt) return false;
  const iso = now.toISOString();
  const room = db.select().from(rooms).where(eq(rooms.id, task.roomId)).get();
  const roomId = room && !room.deletedAt ? room.id : anyRoom(db);
  if (!roomId) return false;
  db.transaction((tx) => {
    tx.update(tasks)
      .set({ deletedAt: null, deletedBy: null, roomId, updatedAt: iso })
      .where(eq(tasks.id, taskId))
      .run();
    tx.update(taskSteps)
      .set({ deletedAt: null, updatedAt: iso })
      .where(and(eq(taskSteps.taskId, taskId), eq(taskSteps.deletedAt, task.deletedAt!)))
      .run();
    for (const c of chained) {
      tx.update(tasks)
        .set({ afterTaskId: taskId, afterDays: c.afterDays ?? 0, updatedAt: iso })
        .where(and(eq(tasks.id, c.id), isNull(tasks.deletedAt), isNull(tasks.afterTaskId)))
        .run();
    }
  });
  return true;
}

/** Recupera una habitación eliminada y las tareas que se fueron con ella. */
export function restoreRoom(db: Db, roomId: string, now: Date): boolean {
  const room = db.select().from(rooms).where(eq(rooms.id, roomId)).get();
  if (!room?.deletedAt) return false;
  const iso = now.toISOString();
  const gone = room.deletedAt;
  const ids = db
    .select({ id: tasks.id })
    .from(tasks)
    .where(and(eq(tasks.roomId, roomId), eq(tasks.deletedAt, gone)))
    .all()
    .map((t) => t.id);
  db.transaction((tx) => {
    tx.update(rooms)
      .set({ deletedAt: null, deletedBy: null, updatedAt: iso })
      .where(eq(rooms.id, roomId))
      .run();
    for (const id of ids) {
      tx.update(tasks)
        .set({ deletedAt: null, deletedBy: null, updatedAt: iso })
        .where(eq(tasks.id, id))
        .run();
      tx.update(taskSteps)
        .set({ deletedAt: null, updatedAt: iso })
        .where(and(eq(taskSteps.taskId, id), eq(taskSteps.deletedAt, gone)))
        .run();
    }
  });
  return true;
}

/** «hoy», «ayer» o «hace N días» (en el día local) para la lista de eliminadas. */
export function deletedWhen(deletedAt: string, today: ISODate): string {
  const days = diffDays(toISODate(new Date(deletedAt)), today);
  if (days <= 0) return 'hoy';
  if (days === 1) return 'ayer';
  return `hace ${days} días`;
}
