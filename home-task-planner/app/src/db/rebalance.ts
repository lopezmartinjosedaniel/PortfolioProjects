import { eq } from 'drizzle-orm';

import { startOfWeek } from '@/domain/calendar';
import type { ISODate } from '@/domain/dates';

import {
  rebalanceWeek,
  type Rebalance,
  type RebalanceChange,
  type RebalanceTask,
} from '@/domain/rebalance';
import { recordLoad, type TieContext } from '@/domain/rotation';
import { planEnd } from '@/domain/weekPlan';

import { buildAssignWorld } from './assignWorld';
import { getLocal, loadAbsences, setLocal } from './personalRepo';
import { plannedOverride } from './planOverrides';
import { doneOnQuery, lastDoneQuery, lastSkipQuery, roomsQuery, tasksQuery } from './queries';
import { openRequestFor } from './requests';
import {
  activeMembers,
  lastDoneByAll,
  loadRecords,
  preferencesLookup,
  autoAssign,
  setAssignee,
} from './sharing';
import { tasks as taskTable } from './schema';
import type { Db } from './types';
import { buildTaskViews } from './views';

/**
 * Propuesta de «Recalcular reparto» (0.39): lo pendiente de hoy a dentro de 6 días (y lo
 * vencido) repartido según lo hecho desde el lunes. No cambia nada hasta `applyRebalance`.
 */
export type RebalanceOptions = {
  /**
   * Ajuste automático diario (0.84, RA1): tampoco mueve lo de hoy ni lo vencido. Lo elegido a
   * mano («La hago yo», reasignar, peticiones aceptadas) no se mueve nunca.
   */
  auto?: boolean;
  /** Con alguien nuevo en el hogar (0.84): el ajuste también reparte lo de hoy. */
  includeToday?: boolean;
};

export function weekRebalance(db: Db, today: ISODate, options: RebalanceOptions = {}): Rebalance {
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
    const movable =
      v.mode === 'rotating' &&
      !plannedOverride(db, row) &&
      !openRequestFor(db, v.id) &&
      row.byHand !== true &&
      !(options.auto && !options.includeToday && v.due <= today);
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
  // Contexto de cada tarea (0.84): racha, rutina, tareas en su habitación y de su tipo.
  const world = buildAssignWorld(db, today);
  const context = new Map<string, TieContext>();
  for (const t of movable) {
    const row = rows.get(t.id);
    if (!row) continue;
    const { streak, awayFromHome, roomCounts, categoryCounts } = world.context(row);
    context.set(t.id, { streak, awayFromHome, roomCounts, categoryCounts });
  }
  const heavyDone = new Map<string, number>();
  for (const r of loadRecords(db, today)) {
    if (r.intensity !== 3 || r.doneOn < monday || r.doneOn > today) continue;
    for (const id of r.memberIds) heavyDone.set(id, (heavyDone.get(id) ?? 0) + r.minutes);
  }
  return rebalanceWeek({
    tasks,
    memberIds: activeMembers(db).map((m) => m.id),
    absences,
    today,
    done,
    lastDoneBy: new Map(movable.map((t) => [t.id, doneBy.get(t.id) ?? new Map()])),
    preferences: new Map(movable.map((t) => [t.id, prefsOf(t.title)])),
    context,
    heavyDone,
  });
}

/** Aplica los cambios de `weekRebalance`. Se sincroniza como cualquier reasignación. */
export function applyRebalance(db: Db, rebalance: Rebalance, now: Date): number {
  // Es el reparto el que decide (no una elección a mano): la próxima vez se reparte sola.
  for (const c of rebalance.changes) autoAssign(db, c.taskId, c.to, now);
  return rebalance.changes.length;
}

/** Último ajuste automático en este móvil: el día y sus cambios (para verlos y deshacerlos). */
export const AUTO_REBALANCE_KEY = 'reparto.auto';

export type AutoRebalanceLog = {
  day: ISODate;
  changes: RebalanceChange[];
  /** Personas del hogar en ese ajuste: si entra alguien, se reparte también lo de hoy. */
  members?: string[];
};

export function parseAutoLog(raw: string | null): AutoRebalanceLog | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as AutoRebalanceLog;
    return typeof v.day === 'string' && Array.isArray(v.changes) ? v : null;
  } catch {
    return null;
  }
}

/**
 * Ajuste automático diario (0.84, lienzo de UX 23, RA1): la primera vez cada día, reparte de
 * nuevo lo pendiente de mañana a 6 días con los mismos criterios que «Recalcular reparto», sin
 * tocar lo de hoy ni lo elegido a mano. Solo en hogares de dos o más personas. Devuelve los
 * cambios, o null si hoy ya se hizo.
 */
export function autoRebalance(db: Db, today: ISODate, now: Date): RebalanceChange[] | null {
  const log = parseAutoLog(getLocal(db, AUTO_REBALANCE_KEY));
  const people = activeMembers(db).map((m) => m.id);
  const joined = people.some((id) => !(log?.members ?? []).includes(id));
  if (log?.day === today && !joined) return null;
  const changes =
    people.length < 2
      ? []
      : weekRebalance(db, today, { auto: true, includeToday: joined && log !== null }).changes;
  for (const c of changes) autoAssign(db, c.taskId, c.to, now);
  const kept =
    log?.day === today
      ? log.changes.filter((c) => !changes.some((x) => x.taskId === c.taskId))
      : [];
  setLocal(
    db,
    AUTO_REBALANCE_KEY,
    JSON.stringify({ day: today, changes: [...kept, ...changes], members: people }),
  );
  return changes;
}

/**
 * «Deshacer» un cambio automático (RA7): la tarea vuelve a quien la tenía, elegida a mano para
 * que el ajuste de mañana no la vuelva a mover. Si ya la tiene otra persona, no hace nada.
 */
export function undoAutoChange(db: Db, change: RebalanceChange, now: Date): boolean {
  const row = db.select().from(taskTable).where(eq(taskTable.id, change.taskId)).get();
  if (!row || row.deletedAt || row.assignedMemberId !== change.to || !change.from) return false;
  setAssignee(db, change.taskId, change.from, now);
  const log = parseAutoLog(getLocal(db, AUTO_REBALANCE_KEY));
  if (log) {
    setLocal(
      db,
      AUTO_REBALANCE_KEY,
      JSON.stringify({ ...log, changes: log.changes.filter((c) => c.taskId !== change.taskId) }),
    );
  }
  return true;
}
