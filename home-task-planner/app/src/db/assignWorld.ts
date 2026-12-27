import { and, desc, eq, isNull } from 'drizzle-orm';

import { startOfWeek } from '@/domain/calendar';
import { guessCategory, isCategory } from '@/domain/categories';
import { addDays, type ISODate } from '@/domain/dates';
import { maskIncludes } from '@/domain/time';
import { MAX_STREAK, recordLoad, type TieContext } from '@/domain/rotation';

import { loadAbsences } from './personalRepo';
import { doneOnQuery, lastDoneQuery, lastSkipQuery, roomsQuery, tasksQuery } from './queries';
import { completionMembers, completions, profiles, tasks } from './schema';
import type { Db } from './types';
import { buildTaskViews, type TaskView } from './views';

type TaskRow = typeof tasks.$inferSelect;

/** Días por delante que cuentan como carga prevista (RA2). */
export const FORECAST_DAYS = 7;

/**
 * Lo que necesita el reparto para decidir con lógica (lienzo de UX 23, 0.84): lo ya asignado
 * por delante, dónde y de qué tipo es lo de cada persona, sus minutos intensos de la semana y
 * su rutina. Se calcula una vez y se actualiza al ir asignando.
 */
export type AssignWorld = {
  today: ISODate;
  views: Map<string, TaskView>;
  /** Lo asignado y pendiente de los próximos 7 días: tarea → persona. */
  ahead: Map<string, string>;
  /** Carga prevista de cada persona (minutos × intensidad de lo asignado por delante). */
  forecast(exceptTaskId?: string): Map<string, number>;
  context(task: TaskRow): TieContext;
  /** Apunta que la tarea pasa a esa persona (para las siguientes decisiones). */
  assign(taskId: string, memberId: string | null): void;
};

const effectiveCategory = (v: Pick<TaskView, 'category' | 'title'>) =>
  v.category ?? guessCategory(v.title);

/** Quién la hizo las últimas veces seguidas y cuántas (RA4). */
export function streakOf(db: Db, taskId: string): { memberId: string; count: number } | null {
  const rows = db
    .select({ id: completions.id, memberId: completionMembers.memberId })
    .from(completions)
    .innerJoin(completionMembers, eq(completionMembers.completionId, completions.id))
    .where(and(eq(completions.taskId, taskId), isNull(completions.deletedAt)))
    .orderBy(desc(completions.doneOn), desc(completions.createdAt))
    .limit(MAX_STREAK * 4)
    .all();
  const byCompletion: string[][] = [];
  for (const r of rows) {
    const last = byCompletion[byCompletion.length - 1];
    if (last && rows[rows.indexOf(r) - 1]?.id === r.id) last.push(r.memberId);
    else byCompletion.push([r.memberId]);
  }
  const first = byCompletion[0];
  if (!first || first.length !== 1) return null;
  let count = 0;
  for (const who of byCompletion) {
    if (who.length === 1 && who[0] === first[0]) count++;
    else break;
  }
  return { memberId: first[0], count };
}

export function buildAssignWorld(db: Db, today: ISODate): AssignWorld {
  const taskRows = tasksQuery(db).all();
  const viewList = buildTaskViews({
    tasks: taskRows,
    rooms: roomsQuery(db).all(),
    lastDone: lastDoneQuery(db).all(),
    skips: lastSkipQuery(db).all(),
    doneToday: doneOnQuery(db, today).all(),
    today,
    absences: loadAbsences(db),
  });
  const views = new Map(viewList.map((v) => [v.id, v]));
  const horizon = addDays(today, FORECAST_DAYS - 1);
  const weekEnd = addDays(startOfWeek(today), 6);
  const dayOf = (v: TaskView) => (v.due < today ? today : v.due);

  const ahead = new Map<string, string>();
  for (const v of viewList) {
    if (v.doneTodayId || v.waiting || v.mode === 'joint' || !v.assignedMemberId) continue;
    if (v.due > horizon) continue;
    ahead.set(v.id, v.assignedMemberId);
  }

  // Minutos intensos ya hechos esta semana (RA3).
  const monday = startOfWeek(today);
  const heavyDone = new Map<string, number>();
  const rows = db
    .select({
      minutes: completions.minutes,
      doneOn: completions.doneOn,
      intensity: tasks.intensity,
      memberId: completionMembers.memberId,
    })
    .from(completions)
    .innerJoin(tasks, eq(tasks.id, completions.taskId))
    .innerJoin(completionMembers, eq(completionMembers.completionId, completions.id))
    .where(isNull(completions.deletedAt))
    .all();
  for (const r of rows) {
    if (r.intensity !== 3 || r.doneOn < monday || r.doneOn > today) continue;
    heavyDone.set(r.memberId, (heavyDone.get(r.memberId) ?? 0) + r.minutes);
  }

  // Rutina de cada persona (RA6): días fuera de casa, sin contar el teletrabajo.
  const routines = db.select().from(profiles).where(isNull(profiles.deletedAt)).all();
  const awayOn = (day: ISODate) =>
    new Set(
      routines
        .filter((p) => maskIncludes(p.awayMask, day) && !maskIncludes(p.teleworkMask, day))
        .map((p) => p.id),
    );

  // Responsable de cada tarea (no conjunta), también más allá de 7 días.
  const current = new Map<string, string>();
  for (const v of viewList) {
    if (v.mode !== 'joint' && v.assignedMemberId) current.set(v.id, v.assignedMemberId);
  }
  const owner = (id: string) => current.get(id) ?? null;
  const count = (keyOf: (v: TaskView) => string | null, key: string | null, except: string) => {
    const out = new Map<string, number>();
    if (!key) return out;
    for (const v of viewList) {
      if (v.id === except || v.mode === 'joint') continue;
      const who = owner(v.id);
      if (!who || keyOf(v) !== key) continue;
      out.set(who, (out.get(who) ?? 0) + 1);
    }
    return out;
  };

  return {
    today,
    views,
    ahead,
    forecast(exceptTaskId) {
      const out = new Map<string, number>();
      for (const [taskId, who] of ahead) {
        if (taskId === exceptTaskId) continue;
        const v = views.get(taskId);
        if (!v) continue;
        out.set(
          who,
          (out.get(who) ?? 0) + recordLoad({ minutes: v.estMinutes, intensity: v.intensity }),
        );
      }
      return out;
    },
    context(task) {
      const v = views.get(task.id);
      const day = v ? dayOf(v) : today;
      const sameDay = (x: TaskView) => x.id !== task.id && dayOf(x) === day;
      const chain = new Map<string, number>();
      const roomToday = new Map<string, number>();
      for (const x of viewList) {
        const who = ahead.get(x.id);
        if (!who || !sameDay(x)) continue;
        if (x.afterTaskId === task.id || (v && v.afterTaskId === x.id)) {
          chain.set(who, (chain.get(who) ?? 0) + 1);
        } else if (!task.wholeHouse && !x.wholeHouse && x.roomId === task.roomId) {
          roomToday.set(who, (roomToday.get(who) ?? 0) + 1);
        }
      }
      let heavyMinutes: Map<string, number> | null = null;
      if (task.intensity === 3) {
        heavyMinutes = new Map(heavyDone);
        for (const [taskId, who] of ahead) {
          const x = views.get(taskId);
          if (!x || taskId === task.id || x.intensity !== 3 || dayOf(x) > weekEnd) continue;
          heavyMinutes.set(who, (heavyMinutes.get(who) ?? 0) + x.estMinutes);
        }
      }
      const category = isCategory(task.category) ? task.category : guessCategory(task.title);
      return {
        streak: streakOf(db, task.id),
        awayFromHome: awayOn(day),
        chain,
        roomToday,
        roomCounts: task.wholeHouse
          ? new Map()
          : count((x) => (x.wholeHouse ? null : x.roomId), task.roomId, task.id),
        categoryCounts: count(effectiveCategory, category, task.id),
        heavyMinutes,
      };
    },
    assign(taskId, memberId) {
      const v = views.get(taskId);
      if (memberId) current.set(taskId, memberId);
      else current.delete(taskId);
      if (memberId && v && !v.doneTodayId && !v.waiting && v.due <= horizon) {
        ahead.set(taskId, memberId);
      } else ahead.delete(taskId);
    },
  };
}
