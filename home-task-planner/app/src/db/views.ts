import type { Absence } from '@/domain/absences';
import type { ISODate } from '@/domain/dates';
import { dueDate, dueStatus, overdueDays, urgencyOn, type DueStatus } from '@/domain/schedule';
import type { HistoryRecord } from '@/domain/stats';
import { maskIncludes } from '@/domain/time';
import { roomCleanliness } from '@/domain/urgency';

import type { rooms, routines, tasks } from './schema';

type TaskRow = typeof tasks.$inferSelect;
type RoomRow = typeof rooms.$inferSelect;

export type TaskView = {
  id: string;
  title: string;
  roomId: string;
  roomName: string;
  frequencyDays: number;
  /** Puntual: se hace una vez (pendientes F3). */
  oneOff: boolean;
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
  /** rotating · fixed · joint */
  mode: 'rotating' | 'fixed' | 'joint';
  /** A quién le toca (null en las conjuntas). */
  assignedMemberId: string | null;
  /** Quién la hizo hoy (si se hizo). */
  doneTodayBy: string[];
  fixedMemberId: string | null;
  startDate: ISODate;
  /** Fijada a mano en el calendario (día y, si se eligió, hora). */
  pinnedDate: ISODate | null;
  pinnedMinutes: number | null;
  /** Pendiente del hogar: sin responsable tras una petición rechazada o caducada. */
  openToAll: boolean;
};

type Input = {
  tasks: TaskRow[];
  rooms: RoomRow[];
  lastDone: { taskId: string; lastDone: string | null }[];
  doneToday: { id: string; taskId: string; memberId?: string | null }[];
  today: ISODate;
  /** Vacaciones y ausencias: las del hogar congelan la urgencia (fase 5). */
  absences?: Absence[];
};

export function buildTaskViews({
  tasks,
  rooms,
  lastDone,
  doneToday,
  today,
  absences = [],
}: Input): TaskView[] {
  const vacations = absences.filter((a) => a.memberId === null);
  const roomNames = new Map(rooms.map((r) => [r.id, r.name]));
  const last = new Map(lastDone.map((l) => [l.taskId, l.lastDone]));
  const done = new Map(doneToday.map((d) => [d.taskId, d.id]));
  const doneBy = new Map<string, string[]>();
  for (const d of doneToday) {
    if (!d.memberId) continue;
    const list = doneBy.get(d.taskId) ?? [];
    if (!list.includes(d.memberId)) list.push(d.memberId);
    doneBy.set(d.taskId, list);
  }
  return (
    tasks
      .filter((t) => roomNames.has(t.roomId))
      // Una puntual hecha desaparece (el día que se hace sigue en «Hechas», para deshacer).
      .filter((t) => !(t.oneOff === true && last.has(t.id) && !done.has(t.id)))
      .map((t) => {
        const lastDoneOn = last.get(t.id) ?? null;
        const oneOff = t.oneOff === true;
        // Una puntual sin fecha toca cada día hasta hacerla; nunca está vencida.
        const undated = oneOff && !t.pinnedDate;
        const due = undated
          ? [today, t.postponedUntil ?? today].sort()[1]
          : dueDate(
              {
                frequencyDays: t.frequencyDays,
                lastDone: lastDoneOn,
                pinnedDate: t.pinnedDate,
                postponedUntil: t.postponedUntil,
              },
              t.startDate,
              vacations,
            );
        return {
          id: t.id,
          title: t.title,
          roomId: t.roomId,
          roomName: roomNames.get(t.roomId) ?? '',
          frequencyDays: t.frequencyDays,
          oneOff,
          intensity: t.intensity as 1 | 2 | 3,
          estMinutes: t.estMinutes,
          lastDone: lastDoneOn,
          due,
          status: dueStatus(due, today),
          overdueDays: overdueDays(due, today),
          urgency: oneOff
            ? due <= today
              ? 1
              : 0
            : urgencyOn(lastDoneOn, t.frequencyDays, today, vacations),
          postponedUntil: t.postponedUntil,
          doneTodayId: done.get(t.id) ?? null,
          mode: t.mode as TaskView['mode'],
          assignedMemberId: t.assignedMemberId,
          doneTodayBy: doneBy.get(t.id) ?? [],
          fixedMemberId: t.fixedMemberId,
          startDate: t.startDate,
          pinnedDate: t.pinnedDate,
          pinnedMinutes: t.pinnedMinutes,
          openToAll: t.openToAll === true,
        };
      })
  );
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
      // Las puntuales no cuentan para el estado de la habitación.
      cleanliness: roomCleanliness(
        own.filter((v) => !v.oneOff).map((v) => (v.doneTodayId ? 0 : v.urgency)),
      ),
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

type RoutineRow = typeof routines.$inferSelect;

export type RoutineView = {
  id: string;
  name: string;
  timeMinutes: number | null;
  daysMask: number;
  ownerMemberId: string | null;
  enabled: boolean;
  /** Todas sus tareas, en orden. */
  tasks: TaskView[];
  /** Hoy es uno de sus días. */
  activeToday: boolean;
  /** Tareas que tocan hoy (o vencidas) y siguen pendientes, en orden. */
  pending: TaskView[];
  doneToday: TaskView[];
  /** Tareas que no tocan hoy. */
  notToday: TaskView[];
  pendingMinutes: number;
};

/** Rutinas con sus tareas y el estado de hoy (espec. M8: cada día muestra solo lo que toca). */
export function buildRoutineViews(
  routineRows: RoutineRow[],
  links: { routineId: string; taskId: string }[],
  views: TaskView[],
  today: ISODate,
): RoutineView[] {
  const byId = new Map(views.map((v) => [v.id, v]));
  return routineRows.map((r) => {
    const own = links
      .filter((l) => l.routineId === r.id)
      .map((l) => byId.get(l.taskId))
      .filter((v): v is TaskView => v !== undefined);
    const pending = own.filter((v) => !v.doneTodayId && v.due <= today);
    return {
      id: r.id,
      name: r.name,
      timeMinutes: r.timeMinutes,
      daysMask: r.daysMask,
      ownerMemberId: r.ownerMemberId,
      enabled: r.enabled,
      tasks: own,
      activeToday: r.enabled && maskIncludes(r.daysMask, today),
      pending,
      doneToday: own.filter((v) => v.doneTodayId),
      notToday: own.filter((v) => !v.doneTodayId && v.due > today),
      pendingMinutes: pending.reduce((s, v) => s + v.estMinutes, 0),
    };
  });
}

export type SplitLists = { mine: TaskView[]; others: TaskView[] };

/**
 * Reparte las tareas pendientes de hoy: las mías (asignadas a mí, conjuntas o aún sin
 * nadie) y las del resto. Sin `myId` (hogar de una persona) todo es «mío».
 */
export function splitByAssignee(views: TaskView[], myId: string | null): SplitLists {
  if (myId === null) return { mine: views, others: [] };
  const mine: TaskView[] = [];
  const others: TaskView[] = [];
  for (const v of views) {
    const isMine = v.mode === 'joint' || v.assignedMemberId === null || v.assignedMemberId === myId;
    (isMine ? mine : others).push(v);
  }
  return { mine, others };
}

type HistoryRow = Omit<HistoryRecord, 'memberIds'> & { memberId: string | null };

/** Junta las filas de `historyQuery` (una por persona) en un registro con todas sus personas. */
export function groupHistory(rows: HistoryRow[]): HistoryRecord[] {
  const byId = new Map<string, HistoryRecord>();
  for (const { memberId, ...r } of rows) {
    const rec = byId.get(r.id) ?? { ...r, memberIds: [] };
    if (memberId && !rec.memberIds.includes(memberId)) rec.memberIds.push(memberId);
    byId.set(r.id, rec);
  }
  return [...byId.values()];
}
