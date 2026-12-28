import { and, eq, inArray, isNull } from 'drizzle-orm';

import { addDays, type ISODate } from '@/domain/dates';
import {
  DEEP_CATALOG,
  parseDeep,
  planWeek,
  type DeepItem,
  type DeepState,
  type PlannedDeep,
} from '@/domain/deepClean';

import type { Db } from './types';
import {
  createTask,
  deleteTask,
  getHousehold,
  postponeTask,
  setTaskCategory,
  setTaskMinutes,
} from './repo';
import { completions, householdSettings, rooms, tasks } from './schema';

/**
 * Limpieza a fondo (0.97, LF): el plan es del hogar (household_settings.deep_clean, se
 * sincroniza) y sus tareas son puntuales normales: salen en Hoy, entran en el reparto y avisan.
 */

export function deepState(db: Db): DeepState {
  const household = getHousehold(db);
  if (!household) return parseDeep(null);
  const row = db
    .select({ deepClean: householdSettings.deepClean })
    .from(householdSettings)
    .where(eq(householdSettings.householdId, household.id))
    .get();
  return parseDeep(row?.deepClean);
}

function saveDeep(db: Db, state: DeepState, now: Date) {
  const household = getHousehold(db);
  if (!household) throw new Error('No hay hogar');
  const iso = now.toISOString();
  const deepClean = JSON.stringify(state);
  db.insert(householdSettings)
    .values({
      id: household.id,
      householdId: household.id,
      deepClean,
      createdAt: iso,
      updatedAt: iso,
    })
    .onConflictDoUpdate({ target: householdSettings.id, set: { deepClean, updatedAt: iso } })
    .run();
}

export type DeepCandidate = DeepItem & { key: string; roomId: string; roomName: string };

/** Lo «a fondo» de cada habitación de la casa, según su tipo. */
export function deepCandidates(db: Db): DeepCandidate[] {
  const list = db
    .select()
    .from(rooms)
    .where(isNull(rooms.deletedAt))
    .orderBy(rooms.sortOrder)
    .all();
  return list.flatMap((r) =>
    (DEEP_CATALOG[r.type] ?? []).map((it) => ({
      ...it,
      key: `${r.id}:${it.title}`,
      roomId: r.id,
      roomName: r.name,
    })),
  );
}

/** Crea las tareas del plan (puntuales con fecha, tipo Limpieza) y guarda el plan. */
export function startDeepClean(
  db: Db,
  planned: PlannedDeep[],
  weeks: number,
  today: ISODate,
  now: Date,
): string[] {
  const household = getHousehold(db);
  if (!household) throw new Error('No hay hogar');
  if (planned.length === 0) throw new Error('Elige al menos una habitación');
  const ids: string[] = [];
  db.transaction((tx) => {
    const t = tx as unknown as Db;
    for (const p of planned) {
      const id = createTask(t, {
        householdId: household.id,
        roomId: p.roomId,
        title: p.title,
        frequencyDays: 1,
        intensity: 3,
        oneOff: true,
        date: p.date < today ? today : p.date,
        today,
        now,
      });
      setTaskMinutes(t, id, p.minutes, now);
      setTaskCategory(t, id, 'limpieza', now);
      ids.push(id);
    }
    const state = deepState(t);
    saveDeep(t, { plan: { start: today, weeks, taskIds: ids }, done: state.done }, now);
  });
  return ids;
}

export type DeepItemState = {
  id: string;
  title: string;
  minutes: number;
  due: ISODate;
  done: boolean;
};

export type DeepProgress = {
  week: number;
  weeks: number;
  total: number;
  done: number;
  items: DeepItemState[];
  /** Lo de la semana en curso (con lo que se arrastra de antes). */
  thisWeek: DeepItemState[];
};

/** Cómo va el plan: hechas, de cuántas, y lo de esta semana. Lo borrado no cuenta. */
export function deepProgress(db: Db, today: ISODate): DeepProgress | null {
  const { plan } = deepState(db);
  if (!plan) return null;
  const rows = plan.taskIds.length
    ? db.select().from(tasks).where(inArray(tasks.id, plan.taskIds)).all()
    : [];
  const doneIds = new Set(
    plan.taskIds.length
      ? db
          .select({ taskId: completions.taskId })
          .from(completions)
          .where(and(inArray(completions.taskId, plan.taskIds), isNull(completions.deletedAt)))
          .all()
          .map((c) => c.taskId)
      : [],
  );
  const items = rows
    .filter((t) => !t.deletedAt)
    .map((t) => ({
      id: t.id,
      title: t.title,
      minutes: t.estMinutes,
      due: (t.postponedUntil ?? t.pinnedDate ?? t.startDate) as ISODate,
      done: doneIds.has(t.id),
    }))
    .sort((a, b) => a.due.localeCompare(b.due));
  const week = Math.max(1, planWeek(plan.start, plan.weeks, today));
  const weekStart = addDays(plan.start, (week - 1) * 7);
  const weekEnd = addDays(weekStart, 6);
  return {
    week,
    weeks: plan.weeks,
    total: items.length,
    done: items.filter((i) => i.done).length,
    items,
    thisWeek: items.filter((i) => i.due <= weekEnd && (!i.done || i.due >= weekStart)),
  };
}

/**
 * Al abrir Hoy: lo que no se hizo en una semana pasada pasa a hoy (LF1 A: «pasa a la
 * siguiente») y, si está todo hecho, el plan se cierra y suma un logro «A fondo» (LF3 A).
 * Devuelve true si se acaba de terminar (para celebrarlo).
 */
export function settleDeep(db: Db, today: ISODate, now: Date): boolean {
  const progress = deepProgress(db, today);
  const state = deepState(db);
  if (!progress || !state.plan) return false;
  const weekStart = addDays(state.plan.start, (progress.week - 1) * 7);
  for (const it of progress.items) {
    if (!it.done && it.due < weekStart) postponeTask(db, it.id, today, now);
  }
  if (progress.items.some((i) => !i.done)) return false;
  // Todo borrado: se cierra sin contar.
  const finished = progress.total > 0;
  saveDeep(db, { plan: null, done: state.done + (finished ? 1 : 0) }, now);
  return finished;
}

/** Deja el plan: borra lo pendiente (lo hecho se queda en el historial). */
export function cancelDeepClean(db: Db, now: Date): number {
  const state = deepState(db);
  if (!state.plan) return 0;
  const doneIds = new Set(
    state.plan.taskIds.length
      ? db
          .select({ taskId: completions.taskId })
          .from(completions)
          .where(inArray(completions.taskId, state.plan.taskIds))
          .all()
          .map((c) => c.taskId)
      : [],
  );
  const pending = state.plan.taskIds.filter((id) => !doneIds.has(id));
  for (const id of pending) deleteTask(db, id, now);
  saveDeep(db, { plan: null, done: state.done }, now);
  return pending.length;
}
