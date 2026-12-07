import type { ISODate } from '@/domain/dates';
import { dueDate, dueStatus, overdueDays, urgencyOn, type DueStatus } from '@/domain/schedule';
import { roomCleanliness } from '@/domain/urgency';

import type { rooms, tasks } from './schema';

type TaskRow = typeof tasks.$inferSelect;
type RoomRow = typeof rooms.$inferSelect;

export type TaskView = {
  id: string;
  title: string;
  roomId: string;
  roomName: string;
  frequencyDays: number;
  intensity: 1 | 2 | 3;
  estMinutes: number;
  lastDone: ISODate | null;
  due: ISODate;
  status: DueStatus;
  overdueDays: number;
  urgency: number;
  postponedUntil: ISODate | null;
  /** Registro de hoy (para deshacer), si se hizo hoy. */
  doneTodayId: string | null;
};

type Input = {
  tasks: TaskRow[];
  rooms: RoomRow[];
  lastDone: { taskId: string; lastDone: string | null }[];
  doneToday: { id: string; taskId: string }[];
  today: ISODate;
};

export function buildTaskViews({ tasks, rooms, lastDone, doneToday, today }: Input): TaskView[] {
  const roomNames = new Map(rooms.map((r) => [r.id, r.name]));
  const last = new Map(lastDone.map((l) => [l.taskId, l.lastDone]));
  const done = new Map(doneToday.map((d) => [d.taskId, d.id]));
  return tasks
    .filter((t) => roomNames.has(t.roomId))
    .map((t) => {
      const lastDoneOn = last.get(t.id) ?? null;
      const due = dueDate(
        {
          frequencyDays: t.frequencyDays,
          lastDone: lastDoneOn,
          pinnedDate: t.pinnedDate,
          postponedUntil: t.postponedUntil,
        },
        t.startDate,
      );
      return {
        id: t.id,
        title: t.title,
        roomId: t.roomId,
        roomName: roomNames.get(t.roomId) ?? '',
        frequencyDays: t.frequencyDays,
        intensity: t.intensity as 1 | 2 | 3,
        estMinutes: t.estMinutes,
        lastDone: lastDoneOn,
        due,
        status: dueStatus(due, today),
        overdueDays: overdueDays(due, today),
        urgency: urgencyOn(lastDoneOn, t.frequencyDays, today),
        postponedUntil: t.postponedUntil,
        doneTodayId: done.get(t.id) ?? null,
      };
    });
}

export type TodayLists = { overdue: TaskView[]; today: TaskView[]; done: TaskView[] };

/** Agrupa para la pantalla Hoy: vencidas, para hoy y hechas hoy (más urgentes primero). */
export function todayLists(views: TaskView[]): TodayLists {
  const byUrgency = (a: TaskView, b: TaskView) =>
    b.urgency - a.urgency || a.title.localeCompare(b.title);
  return {
    overdue: views.filter((v) => !v.doneTodayId && v.status === 'overdue').sort(byUrgency),
    today: views.filter((v) => !v.doneTodayId && v.status === 'today').sort(byUrgency),
    done: views.filter((v) => v.doneTodayId).sort((a, b) => a.title.localeCompare(b.title)),
  };
}

export type RoomView = {
  id: string;
  name: string;
  type: string;
  cleanliness: number;
  pending: number;
  overdue: number;
  next: TaskView | null;
  taskCount: number;
};

export function buildRoomViews(rooms: RoomRow[], views: TaskView[]): RoomView[] {
  return rooms.map((r) => {
    const own = views.filter((v) => v.roomId === r.id);
    const open = own.filter((v) => !v.doneTodayId);
    const next =
      [...open].sort((a, b) => a.due.localeCompare(b.due) || b.urgency - a.urgency)[0] ?? null;
    return {
      id: r.id,
      name: r.name,
      type: r.type,
      cleanliness: roomCleanliness(own.map((v) => (v.doneTodayId ? 0 : v.urgency))),
      pending: open.filter((v) => v.status !== 'upcoming').length,
      overdue: open.filter((v) => v.status === 'overdue').length,
      next,
      taskCount: own.length,
    };
  });
}

/** Estado medio de la casa (0–1). */
export function houseCleanliness(roomViews: RoomView[]): number {
  const withTasks = roomViews.filter((r) => r.taskCount > 0);
  if (withTasks.length === 0) return 1;
  return withTasks.reduce((s, r) => s + r.cleanliness, 0) / withTasks.length;
}
