import { isDayPart, type DayPart } from '@/domain/dayPart';
import { parseSeason, seasonDue } from '@/domain/season';
import type { Absence } from '@/domain/absences';
import { diffDays, type ISODate } from '@/domain/dates';
import {
  chainedDue,
  dueDate,
  dueStatus,
  overdueDays,
  urgencyOn,
  type DueStatus,
} from '@/domain/schedule';
import {
  approxFrequency,
  formatRecurrence,
  parseRecurrence,
  recurrenceDue,
} from '@/domain/recurrence';
import type { HistoryRecord } from '@/domain/stats';
import { maskIncludes } from '@/domain/time';

import { guessCategory, isCategory, type TaskCategory } from '@/domain/categories';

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
  /** «Quién puede hacerla» (0.101, SB6): ids separados por comas; null = todas. */
  eligibleMemberIds: string | null;
  /**
   * Priorizada en Hoy (0.101, lienzo 38, PR1 B y PR2 A): la ve todo el hogar y deja de estarlo
   * en cuanto alguien la hace (deshacer la vuelve a dejar priorizada).
   */
  prioritized?: boolean;
  /** Encadenada: toca N días después de hacer otra tarea. */
  afterTaskId: string | null;
  afterDays: number;
  /** Título de la tarea anterior, si es encadenada. */
  afterTitle: string | null;
  /** Encadenada que espera a que se haga la anterior: no toca hasta entonces. */
  waiting: boolean;
  /** Temporada (0.94): meses en que toca; null = todo el año. */
  season?: number[] | null;
  /** Fuera de temporada ahora: no toca hasta `due` (el primer día de la siguiente). */
  offSeason?: boolean;
  /** En pausa (0.94): no toca ni cuenta hasta reactivarla. */
  paused?: boolean;
  /** Días concretos (HU4.5): patrón de domain/recurrence.ts; null = cada N días. */
  recurrence: string | null;
  /** Momento del día elegido (0.46); null = cuando sea. */
  dayPart: DayPart | null;
  /** Nota de la tarea (0.63), si tiene. */
  note?: string | null;
  /**
   * Toda la casa (0.48): una tarea que cuenta en cada habitación. `estMinutes` es el total
   * (minutos por habitación × habitaciones) y `perRoomMinutes`, lo de una habitación.
   */
  wholeHouse: boolean;
  /** Tipo de tarea (0.84): el elegido o, si no, el que sale del título. */
  category?: TaskCategory | null;
  /** Persona elegida a mano (0.84): el ajuste automático no la mueve. */
  byHand?: boolean;
  /** Día en que el ajuste automático se la dio a quien la tiene (0.86, RV6). */
  autoOn?: string | null;
  perRoomMinutes: number;
};

type Input = {
  tasks: TaskRow[];
  rooms: RoomRow[];
  lastDone: { taskId: string; lastDone: string | null; lastCompletedAt?: string | null }[];
  doneToday: { id: string; taskId: string; memberId?: string | null }[];
  /** Último día que se quitó cada tarea de hoy (0.44): la siguiente vez cuenta desde ahí. */
  skips?: { taskId: string; day: string | null }[];
  today: ISODate;
  /** Vacaciones y ausencias: las del hogar congelan la urgencia (fase 5). */
  absences?: Absence[];
};

/** ¿Sigue priorizada? Sí, si nadie la ha hecho desde que se priorizó (0.101, PR2 A). */
export function isPrioritized(prioritizedAt: string | null, lastCompletedAt: string | null) {
  return prioritizedAt !== null && (lastCompletedAt === null || lastCompletedAt < prioritizedAt);
}

export function buildTaskViews({
  tasks,
  rooms,
  lastDone,
  doneToday,
  skips = [],
  today,
  absences = [],
}: Input): TaskView[] {
  const vacations = absences.filter((a) => a.memberId === null);
  const roomNames = new Map(rooms.map((r) => [r.id, r.name]));
  const last = new Map(lastDone.map((l) => [l.taskId, l.lastDone]));
  const lastAt = new Map(lastDone.map((l) => [l.taskId, l.lastCompletedAt ?? null]));
  // Punto de partida de cada tarea: la última vez que se hizo o que se quitó de hoy (0.44). Una
  // tarea quitada vuelve en su siguiente vez, como si se hubiera hecho ese día, pero sin contar
  // como hecha (ni para «Última vez» ni para las encadenadas detrás de ella).
  const anchor = new Map(last);
  for (const k of skips) {
    if (!k.day) continue;
    const prev = anchor.get(k.taskId);
    if (!prev || k.day > prev) anchor.set(k.taskId, k.day);
  }
  const done = new Map(doneToday.map((d) => [d.taskId, d.id]));
  const doneBy = new Map<string, string[]>();
  for (const d of doneToday) {
    if (!d.memberId) continue;
    const list = doneBy.get(d.taskId) ?? [];
    if (!list.includes(d.memberId)) list.push(d.memberId);
    doneBy.set(d.taskId, list);
  }
  // Una fecha fijada ya cumplida (hecha ese día o después) no manda (0.88.2): si no, fijar para hoy
  // una tarea ya hecha hoy (Planificar o Visitas en casa) la dejaba vencida al día siguiente.
  const pinOf = (t: TaskRow): ISODate | null => {
    const doneOn = last.get(t.id);
    return t.pinnedDate && !(doneOn && doneOn >= t.pinnedDate) ? t.pinnedDate : null;
  };
  const byId = new Map(tasks.map((t) => [t.id, t]));
  /** Fecha de las encadenadas, resolviendo cadenas (A → B → C) y evitando ciclos. */
  const chained = new Map<string, { due: ISODate; waiting: boolean; previous: TaskRow } | null>();
  const chainOf = (t: TaskRow, seen: Set<string>) => {
    if (chained.has(t.id)) return chained.get(t.id) ?? null;
    const previous = t.afterTaskId ? byId.get(t.afterTaskId) : undefined;
    let result: { due: ISODate; waiting: boolean; previous: TaskRow } | null = null;
    if (previous && roomNames.has(previous.roomId) && !seen.has(previous.id)) {
      seen.add(t.id);
      const before = chainOf(previous, seen);
      const { due, waiting } = chainedDue({
        afterDays: t.afterDays ?? 0,
        previousLastDone: last.get(previous.id) ?? null,
        previousDue: before ? before.due : plainDue(previous),
        lastDone: anchor.get(t.id) ?? null,
        today,
      });
      result = { due, waiting, previous };
    }
    chained.set(t.id, result);
    return result;
  };
  const plainDue = (t: TaskRow): ISODate => {
    const pattern = t.oneOff === true ? null : parseRecurrence(t.recurrence);
    if (pattern) {
      return recurrenceDue(
        pattern,
        {
          lastDone: anchor.get(t.id) ?? null,
          pinnedDate: pinOf(t),
          postponedUntil: t.postponedUntil,
        },
        t.startDate,
        vacations,
      );
    }
    return t.oneOff === true && !t.pinnedDate
      ? [today, t.postponedUntil ?? today].sort()[1]
      : dueDate(
          {
            frequencyDays: t.frequencyDays,
            lastDone: anchor.get(t.id) ?? null,
            pinnedDate: pinOf(t),
            postponedUntil: t.postponedUntil,
          },
          t.startDate,
          vacations,
        );
  };
  return (
    tasks
      .filter((t) => roomNames.has(t.roomId))
      // Una puntual hecha desaparece (el día que se hace sigue en «Hechas», para deshacer).
      .filter((t) => !(t.oneOff === true && last.has(t.id) && !done.has(t.id)))
      .map((t) => {
        const lastDoneOn = last.get(t.id) ?? null;
        const oneOff = t.oneOff === true;
        const chain = chainOf(t, new Set());
        // Una puntual sin fecha toca cada día hasta hacerla; nunca está vencida.
        // Una encadenada toca N días después de la anterior (aplazar o fijar mandan).
        const pin = pinOf(t);
        const baseDue = chain
          ? (pin ?? [chain.due, t.postponedUntil ?? chain.due].sort()[1])
          : plainDue(t);
        // Temporada (0.94, QC1): fuera de ella, la fecha pasa al inicio de la siguiente. Lo fijado
        // a mano manda.
        const season = parseSeason(t.season);
        const due = pin ? baseDue : seasonDue(baseDue, today, season);
        const offSeason = due !== baseDue;
        // En pausa (0.94): no toca, como una encadenada que espera.
        const paused = !!t.pausedAt;
        // Fijarla a mano en el calendario la saca de la espera.
        const waiting = (chain?.waiting === true && !pin) || offSeason || paused;
        const pattern = chain || oneOff ? null : parseRecurrence(t.recurrence);
        return {
          id: t.id,
          title: t.title,
          roomId: t.roomId,
          roomName: t.wholeHouse === true ? WHOLE_HOUSE : (roomNames.get(t.roomId) ?? ''),
          frequencyDays: t.frequencyDays,
          oneOff,
          intensity: t.intensity as 1 | 2 | 3,
          estMinutes: t.wholeHouse === true ? t.estMinutes * roomNames.size : t.estMinutes,
          wholeHouse: t.wholeHouse === true,
          category: isCategory(t.category) ? t.category : guessCategory(t.title),
          byHand: t.byHand === true,
          autoOn: t.autoOn ?? null,
          perRoomMinutes: t.estMinutes,
          lastDone: lastDoneOn,
          due,
          status: waiting ? 'upcoming' : dueStatus(due, today),
          overdueDays: waiting ? 0 : overdueDays(due, today),
          urgency: waiting
            ? 0
            : pattern
              ? Math.max(0, 1 + diffDays(due, today) / approxFrequency(pattern))
              : oneOff || chain
                ? due <= today
                  ? 1
                  : 0
                : urgencyOn(anchor.get(t.id) ?? null, t.frequencyDays, today, vacations),
          postponedUntil: t.postponedUntil,
          doneTodayId: done.get(t.id) ?? null,
          mode: t.mode as TaskView['mode'],
          assignedMemberId: t.assignedMemberId,
          doneTodayBy: doneBy.get(t.id) ?? [],
          fixedMemberId: t.fixedMemberId,
          startDate: t.startDate,
          pinnedDate: pin,
          pinnedMinutes: pin ? t.pinnedMinutes : null,
          openToAll: t.openToAll === true,
          eligibleMemberIds: t.eligibleMemberIds ?? null,
          prioritized: isPrioritized(t.prioritizedAt ?? null, lastAt.get(t.id) ?? null),
          afterTaskId: chain ? chain.previous.id : null,
          afterDays: chain ? (t.afterDays ?? 0) : 0,
          afterTitle: chain ? chain.previous.title : null,
          waiting,
          season,
          offSeason,
          paused,
          recurrence: pattern ? formatRecurrence(pattern) : null,
          dayPart: isDayPart(t.dayPart) ? t.dayPart : null,
          note: t.note?.trim() ? t.note.trim() : null,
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

/** Nombre que se muestra en lugar de la habitación en las tareas de toda la casa (0.48). */
export const WHOLE_HOUSE = 'Toda la casa';

/** Si la tarea cuenta en esa habitación: la suya o, si es de toda la casa, cualquiera. */
export function inRoom(v: Pick<TaskView, 'roomId' | 'wholeHouse'>, roomId: string): boolean {
  return v.wholeHouse || v.roomId === roomId;
}

export type RoomView = {
  id: string;
  name: string;
  type: string;
  /**
   * Progreso de hoy (0–1, 0.39.1): hechas hoy ÷ (hechas hoy + vencidas + de hoy). Sin nada
   * que hacer hoy, 1. Antes era la urgencia media de todas sus tareas, también las futuras.
   */
  progress: number;
  /** Hechas hoy en la habitación. */
  doneToday: number;
  /** Lo de hoy: hechas hoy más vencidas y para hoy sin hacer. */
  due: number;
  pending: number;
  overdue: number;
  next: TaskView | null;
  taskCount: number;
};

export function buildRoomViews(rooms: RoomRow[], views: TaskView[]): RoomView[] {
  return rooms.map((r) => {
    const own = views.filter((v) => inRoom(v, r.id));
    const open = own.filter((v) => !v.doneTodayId);
    const next =
      [...open].sort((a, b) => a.due.localeCompare(b.due) || b.urgency - a.urgency)[0] ?? null;
    const pending = open.filter((v) => v.status !== 'upcoming').length;
    const doneToday = own.filter((v) => v.doneTodayId).length;
    const due = doneToday + pending;
    return {
      id: r.id,
      name: r.name,
      type: r.type,
      progress: due === 0 ? 1 : doneToday / due,
      doneToday,
      due,
      pending,
      overdue: open.filter((v) => v.status === 'overdue').length,
      next,
      taskCount: own.length,
    };
  });
}

/** Progreso de hoy de toda la casa (0–1): lo hecho hoy sobre lo vencido y de hoy. */
export function houseProgress(roomViews: RoomView[]): number {
  const due = roomViews.reduce((s, r) => s + r.due, 0);
  return due === 0 ? 1 : roomViews.reduce((s, r) => s + r.doneToday, 0) / due;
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
