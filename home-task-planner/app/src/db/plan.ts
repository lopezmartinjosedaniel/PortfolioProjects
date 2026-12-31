import { and, eq } from 'drizzle-orm';

import type { ISODate } from '@/domain/dates';
import { forecastTasks } from '@/domain/forecast';
import { activePairs, orderNeighbours, parseTaskOrder } from '@/domain/logicalOrder';
import {
  overrideId,
  planEnd,
  planWeek,
  type PlanItem,
  type PlanTask,
  type WeekPlan,
} from '@/domain/weekPlan';

import { loadAbsences } from './personalRepo';
import { activeOverrides } from './planOverrides';
import { doneOnQuery, lastDoneQuery, lastSkipQuery, roomsQuery, tasksQuery } from './queries';
import { getHousehold } from './repo';
import { householdSettings, planOverrides } from './schema';
import {
  activeMembers,
  currentLoads,
  lastDoneByAll,
  preferencesLookup,
  reassignTask,
  setAssignee,
} from './sharing';
import { loadWeights } from './loadShares';
import type { Db } from './types';
import { buildTaskViews, type TaskView } from './views';

export type WeekPlanData = WeekPlan & { views: Map<string, TaskView>; from: ISODate; to: ISODate };

/** Reparto de la semana (hoy y los 6 días siguientes) con los datos del móvil. */
export function weekPlanData(db: Db, today: ISODate): WeekPlanData {
  const absences = loadAbsences(db);
  const taskRows = tasksQuery(db).all();
  const views = buildTaskViews({
    tasks: taskRows,
    rooms: roomsQuery(db).all(),
    lastDone: lastDoneQuery(db).all(),
    skips: lastSkipQuery(db).all(),
    doneToday: doneOnQuery(db, today).all(),
    today,
    absences,
  });
  const memberIds = activeMembers(db).map((m) => m.id);
  const to = planEnd(today);
  const occurrences = forecastTasks(
    views.map((v) => ({
      id: v.id,
      due: v.due,
      frequencyDays: v.frequencyDays,
      estMinutes: v.estMinutes,
      mode: v.mode,
      fixedMemberId: v.fixedMemberId,
      assignedMemberId: v.assignedMemberId,
      pinnedDate: v.pinnedDate,
      pinnedMinutes: v.pinnedMinutes,
      oneOff: v.oneOff,
      recurrence: v.recurrence,
    })),
    today,
    to,
    today,
    { absences, memberIds },
  );
  const orderRaw = db.select({ v: householdSettings.taskOrder }).from(householdSettings).get();
  const orderWith = orderNeighbours(activePairs(views, parseTaskOrder(orderRaw?.v ?? null)));
  const planTasks = new Map<string, PlanTask>(
    views.map((v) => [
      v.id,
      {
        id: v.id,
        intensity: v.intensity,
        frequencyDays: v.frequencyDays,
        mode: v.mode,
        fixedMemberId: v.fixedMemberId,
        openToAll: v.openToAll,
        eligibleMemberIds: v.eligibleMemberIds,
        dayPart: v.dayPart,
        afterTaskId: v.afterTaskId,
        orderWith: [...(orderWith.get(v.id) ?? [])],
      },
    ]),
  );
  const titles = new Map(taskRows.map((t) => [t.id, t.title]));
  const doneBy = lastDoneByAll(db);
  const prefsOf = preferencesLookup(db);
  const plan = planWeek({
    occurrences,
    tasks: planTasks,
    memberIds,
    absences,
    loads: currentLoads(db, today),
    lastDoneBy: new Map(views.map((v) => [v.id, doneBy.get(v.id) ?? new Map()])),
    preferences: new Map(views.map((v) => [v.id, prefsOf(titles.get(v.id) ?? '')])),
    overrides: activeOverrides(db),
    weights: loadWeights(db, memberIds),
  });
  return { ...plan, views: new Map(views.map((v) => [v.id, v])), from: today, to };
}

/**
 * Cambia a mano quién hará una vez de una tarea (null = lo que salga por carga).
 * La próxima vez cambia ya el responsable (como reasignar en Hoy); las siguientes se
 * guardan como cambio a mano, que se aplica cuando llegue su turno y se sincroniza.
 */
export function setPlanAssignee(
  db: Db,
  item: Pick<PlanItem, 'taskId' | 'date' | 'first'>,
  memberId: string | null,
  today: ISODate,
  now: Date,
) {
  const household = getHousehold(db);
  if (!household) throw new Error('No hay hogar');
  const id = overrideId(item.taskId, item.date);
  const iso = now.toISOString();
  const existing = db.select().from(planOverrides).where(eq(planOverrides.id, id)).get();

  if (item.first) {
    // La próxima vez es la asignación real: sin cambio guardado que compita con ella.
    if (existing && !existing.deletedAt) {
      db.update(planOverrides)
        .set({ deletedAt: iso, updatedAt: iso })
        .where(eq(planOverrides.id, id))
        .run();
    }
    if (memberId) setAssignee(db, item.taskId, memberId, now);
    else reassignTask(db, item.taskId, today, now);
    return;
  }

  if (memberId === null) {
    if (existing && !existing.deletedAt) {
      db.update(planOverrides)
        .set({ deletedAt: iso, updatedAt: iso })
        .where(eq(planOverrides.id, id))
        .run();
    }
    return;
  }
  db.insert(planOverrides)
    .values({
      id,
      householdId: household.id,
      taskId: item.taskId,
      onDate: item.date,
      memberId,
      createdAt: iso,
      updatedAt: iso,
    })
    .onConflictDoUpdate({
      target: planOverrides.id,
      set: { memberId, deletedAt: null, updatedAt: iso },
    })
    .run();
}

/** Quita todos los cambios a mano de la semana: vuelve al reparto por carga. */
export function clearPlanOverrides(db: Db, from: ISODate, to: ISODate, now: Date): number {
  const iso = now.toISOString();
  const rows = activeOverrides(db).filter((o) => o.onDate >= from && o.onDate <= to);
  for (const o of rows) {
    db.update(planOverrides)
      .set({ deletedAt: iso, updatedAt: iso })
      .where(and(eq(planOverrides.id, o.id)))
      .run();
  }
  return rows.length;
}
