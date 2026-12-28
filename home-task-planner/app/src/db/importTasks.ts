import { eq, isNull } from 'drizzle-orm';

import type { ISODate } from '@/domain/dates';
import { roomTypeFor, type ImportItem } from '@/domain/importTasks';
import { fold } from '@/domain/quickAdd';

import { bulkDelete } from './bulk';
import { addRoom, createTask, deleteRoom, setTaskMinutes, setTaskNote } from './repo';
import { rooms, tasks } from './schema';
import type { Db } from './types';

export type ImportDone = { taskIds: string[]; roomIds: string[] };

/**
 * Crea las tareas importadas (0.95, QD1) y las habitaciones nuevas que nombran (una por nombre).
 * Las habitaciones nuevas se crean vacías, sin las tareas de plantilla.
 */
export function importTasks(
  db: Db,
  items: ImportItem[],
  householdId: string,
  today: ISODate,
  now: Date,
): ImportDone {
  const roomIds: string[] = [];
  const created = new Map<string, string>();
  const taskIds: string[] = [];
  for (const item of items) {
    let roomId = item.roomId;
    if (!roomId && item.newRoom) {
      const key = fold(item.newRoom);
      roomId = created.get(key) ?? null;
      if (!roomId) {
        roomId = addRoom(db, {
          householdId,
          type: roomTypeFor(item.newRoom),
          name: item.newRoom,
          withTemplate: false,
          today,
          now,
        });
        created.set(key, roomId);
        roomIds.push(roomId);
      }
    }
    if (!roomId) continue;
    const id = createTask(db, {
      householdId,
      roomId,
      title: item.title,
      frequencyDays: item.frequencyDays,
      intensity: item.intensity,
      oneOff: item.oneOff,
      date: item.date && item.date >= today ? item.date : null,
      recurrence: item.recurrence,
      today,
      now,
    });
    if (item.minutes) setTaskMinutes(db, id, item.minutes, now);
    if (item.note) setTaskNote(db, id, item.note, now);
    taskIds.push(id);
  }
  return { taskIds, roomIds };
}

/** «Deshacer» la importación: quita las tareas y las habitaciones que se crearon. */
export function undoImport(db: Db, done: ImportDone, now: Date) {
  bulkDelete(db, done.taskIds, now);
  for (const id of done.roomIds) {
    const left = db
      .select({ id: tasks.id })
      .from(tasks)
      .where(eq(tasks.roomId, id))
      .all()
      .filter((t) => !done.taskIds.includes(t.id));
    const room = db.select().from(rooms).where(eq(rooms.id, id)).get();
    if (room && !room.deletedAt && left.length === 0) deleteRoom(db, id, now);
  }
}

/** Tareas vivas para avisar de duplicados. */
export function existingTasks(db: Db) {
  return db
    .select({ title: tasks.title, roomId: tasks.roomId })
    .from(tasks)
    .where(isNull(tasks.deletedAt))
    .all();
}
