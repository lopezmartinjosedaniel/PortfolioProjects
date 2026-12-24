import { startOfWeek } from '@/domain/calendar';
import type { ISODate } from '@/domain/dates';
import { rebalanceWeek, type Rebalance, type RebalanceTask } from '@/domain/rebalance';
import { recordLoad } from '@/domain/rotation';
import { planEnd } from '@/domain/weekPlan';

import { loadAbsences } from './personalRepo';
import { plannedOverride } from './planOverrides';
import { doneOnQuery, lastDoneQuery, lastSkipQuery, roomsQuery, tasksQuery } from './queries';
import { openRequestFor } from './requests';
import {
  activeMembers,
  lastDoneByAll,
  loadRecords,
  preferencesLookup,
  setAssignee,
} from './sharing';
import type { Db } from './types';
import { buildTaskViews } from './views';

/**
 * Propuesta de «Recalcular reparto» (0.39): lo pendiente de hoy a dentro de 6 días (y lo
 * vencido) repartido según lo hecho desde el lunes. No cambia nada hasta `applyRebalance`.
 */
export function weekRebalance(db: Db, today: ISODate): Rebalance {
  const absences = loadAbsences(db);
  const taskRows = tasksQuery(db).all();
  const rows = new Map(taskRows.map((t) => [t.id, t]));
  const views = buildTaskViews({
    tasks: taskRows,
    rooms: roomsQuery(db).all(),
    lastDone: lastDoneQuery(db).all(),
    skips: lastSkipQuery(db).all(),
    doneToday: doneOnQuery(db, today).all(),
    today,
    absences,
  });
  const end = planEnd(today);
  const tasks: RebalanceTask[] = [];
  for (const v of views) {
    const row = rows.get(v.id);
    // Esperando a otra, sin fecha esta semana, hecha y sin más veces o para quien pueda.
    if (!row || v.waiting || v.due > end || v.openToAll) continue;
    if (v.oneOff && v.doneTodayId) continue;
    const base = {
      id: v.id,
      title: v.title,
      due: v.due,
      estMinutes: v.estMinutes,
      intensity: v.intensity,
      memberId: v.assignedMemberId,
      roomId: v.wholeHouse ? undefined : v.roomId,
      afterTaskId: v.afterTaskId,
    };
    if (v.mode === 'joint') {
      tasks.push({ ...base, memberId: null, movable: false, joint: true });
      continue;
    }
    const movable = v.mode === 'rotating' && !plannedOverride(db, row) && !openRequestFor(db, v.id);
    tasks.push({ ...base, movable });
  }

  const monday = startOfWeek(today);
  const done = new Map<string, { minutes: number; load: number }>();
  for (const r of loadRecords(db, today)) {
    if (r.doneOn < monday || r.doneOn > today) continue;
    for (const id of r.memberIds) {
      const d = done.get(id) ?? { minutes: 0, load: 0 };
      done.set(id, { minutes: d.minutes + r.minutes, load: d.load + recordLoad(r) });
    }
  }

  const movable = tasks.filter((t) => t.movable);
  const doneBy = lastDoneByAll(db);
  const prefsOf = preferencesLookup(db);
  return rebalanceWeek({
    tasks,
    memberIds: activeMembers(db).map((m) => m.id),
    absences,
    today,
    done,
    lastDoneBy: new Map(movable.map((t) => [t.id, doneBy.get(t.id) ?? new Map()])),
    preferences: new Map(movable.map((t) => [t.id, prefsOf(t.title)])),
  });
}

/** Aplica los cambios de `weekRebalance`. Se sincroniza como cualquier reasignación. */
export function applyRebalance(db: Db, rebalance: Rebalance, now: Date): number {
  for (const c of rebalance.changes) setAssignee(db, c.taskId, c.to, now);
  return rebalance.changes.length;
}
