import { eligibleAmong } from '@/domain/eligible';
import { and, eq, gt, gte, isNull, lte, max, or } from 'drizzle-orm';

import {
  awayDays,
  isAway,
  isAwayFor,
  isPartial,
  taskWindow,
  type Absence,
  type TimeWindow,
} from '@/domain/absences';
import { addDays, type ISODate } from '@/domain/dates';
import { parsePreferences } from '@/domain/profile';
import {
  LOAD_WINDOW_DAYS,
  MAX_SPREAD_DAYS,
  memberLoads,
  pickAssignee,
  recordLoad,
  type LoadRecord,
  type Preference,
} from '@/domain/rotation';

import { weighLoads } from '@/domain/loadShares';

import { extraLoadRecords } from './extraWork';
import { loadWeights } from './loadShares';
import { plannedOverride } from './planOverrides';
import { absences, completionMembers, completions, members, profiles, tasks } from './schema';
import { buildAssignWorld, routineOwners, type AssignWorld } from './assignWorld';
import type { Db } from './types';

export type TaskMode = 'rotating' | 'fixed' | 'joint';

/** Personas del hogar (sin las que salieron), por orden de entrada. */
export function activeMembers(db: Db) {
  return db
    .select()
    .from(members)
    .where(isNull(members.deletedAt))
    .orderBy(members.createdAt, members.id)
    .all();
}

/**
 * Registros de los últimos 14 días con quién los hizo, para calcular la carga. También los de
 * hasta un año de las tareas que tocan cada más de 14 días (0.105, RF1): su esfuerzo se reparte
 * a lo largo de su frecuencia (`loadShare`).
 */
export function loadRecords(db: Db, today: ISODate): LoadRecord[] {
  const from = addDays(today, -(LOAD_WINDOW_DAYS - 1));
  const yearAgo = addDays(today, -(MAX_SPREAD_DAYS - 1));
  const rows = db
    .select({
      id: completions.id,
      doneOn: completions.doneOn,
      minutes: completions.minutes,
      intensity: tasks.intensity,
      frequencyDays: tasks.frequencyDays,
      memberId: completionMembers.memberId,
    })
    .from(completions)
    .innerJoin(tasks, eq(tasks.id, completions.taskId))
    .innerJoin(completionMembers, eq(completionMembers.completionId, completions.id))
    .where(
      and(
        isNull(completions.deletedAt),
        or(
          gte(completions.doneOn, from),
          and(gt(tasks.frequencyDays, LOAD_WINDOW_DAYS), gte(completions.doneOn, yearAgo)),
        ),
      ),
    )
    .all();
  const byId = new Map<string, LoadRecord>();
  for (const r of rows) {
    const rec = byId.get(r.id) ?? {
      doneOn: r.doneOn,
      minutes: r.minutes,
      intensity: r.intensity as 1 | 2 | 3,
      frequencyDays: r.frequencyDays,
      memberIds: [],
    };
    rec.memberIds.push(r.memberId);
    byId.set(r.id, rec);
  }
  // Lo que no se ve (0.99, QE1): también cuenta en la carga.
  return [...byId.values(), ...extraLoadRecords(db, from)];
}

function absenceList(db: Db): Absence[] {
  return db.select().from(absences).where(isNull(absences.deletedAt)).all();
}

/** Personas del hogar que están hoy (sin ausencia ni vacaciones). */
export function availableMembers(db: Db, today: ISODate) {
  const away = absenceList(db);
  return activeMembers(db).filter((m) => !isAway(away, m.id, today));
}

/**
 * Quién está cada día (0.86, lienzo de UX 24, RV1): se decide con quien estará en casa el
 * día que toca la tarea, no solo hoy. Lee ausencias y personas una sola vez.
 */
export function presenceLookup(db: Db): (day: ISODate, window?: TimeWindow | null) => string[] {
  const away = absenceList(db);
  const people = activeMembers(db).map((m) => m.id);
  const cache = new Map<string, string[]>();
  return (day, window = null) => {
    // Con hora o momento del día (0.96), quien esté a ese rato.
    const key = window ? `${day}@${window[0]}-${window[1]}` : day;
    let ids = cache.get(key);
    if (!ids) {
      ids = people.filter((id) => !isAwayFor(away, id, day, window));
      cache.set(key, ids);
    }
    return ids;
  };
}

/** Cuándo se hace la tarea el día que toca (0.96, ausencias por horas). */
function windowOn(
  task: {
    pinnedDate: string | null;
    pinnedMinutes: number | null;
    dayPart: string | null;
    estMinutes: number;
  },
  day: ISODate,
): TimeWindow | null {
  return taskWindow({
    pinnedMinutes: task.pinnedDate === day ? task.pinnedMinutes : null,
    dayPart: task.dayPart,
    estMinutes: task.estMinutes,
  });
}

/**
 * Carga de 14 días de cada persona activa, normalizada por los días presentes
 * (sin contar ausencias ni vacaciones, espec. M10).
 */
export function currentLoads(db: Db, today: ISODate, windowDays: number = LOAD_WINDOW_DAYS) {
  const people = activeMembers(db);
  const away = absenceList(db);
  const from = addDays(today, -(windowDays - 1));
  return memberLoads(
    people.map((m) => {
      const joinedOn = m.createdAt.slice(0, 10);
      return {
        id: m.id,
        joinedOn,
        awayDays: awayDays(away, m.id, joinedOn > from ? joinedOn : from, today),
      };
    }),
    loadRecords(db, today),
    today,
    windowDays,
  );
}

/**
 * Minutos hechos por cada persona en los últimos días (0.108, tablero 54, RV3 A): lo que Hogar ›
 * Personas enseña en lugar de los «puntos de carga». Una tarea hecha entre varias cuenta entera
 * para cada una.
 */
export function recentMinutes(
  db: Db,
  today: ISODate,
  days: number = LOAD_WINDOW_DAYS,
): Map<string, number> {
  const rows = db
    .select({ minutes: completions.minutes, memberId: completionMembers.memberId })
    .from(completions)
    .innerJoin(completionMembers, eq(completionMembers.completionId, completions.id))
    .where(
      and(
        isNull(completions.deletedAt),
        gte(completions.doneOn, addDays(today, -(days - 1))),
        lte(completions.doneOn, today),
      ),
    )
    .all();
  const out = new Map<string, number>();
  for (const r of rows) out.set(r.memberId, (out.get(r.memberId) ?? 0) + (r.minutes ?? 0));
  return out;
}

/**
 * Días hechos que cuentan para decidir (0.86, lienzo de UX 24, RV4): los últimos 7, más lo
 * asignado para los 7 siguientes, igual al hacer una tarea, en el ajuste diario y en
 * «Recalcular reparto». Lo que se enseña en Hogar son los minutos de 14 días (`recentMinutes`).
 */
export const DECISION_DONE_DAYS = 7;

/** Preferencias (me gusta / prefiero evitar) de cada persona para una tarea. */
export function preferencesFor(db: Db, title: string): Map<string, Preference> {
  return preferencesLookup(db)(title);
}

/**
 * Preferencias de todas las tareas leyendo los perfiles una sola vez (D8): el reparto de la
 * semana y el reequilibrio las piden para cada tarea.
 */
export function preferencesLookup(db: Db): (title: string) => Map<string, Preference> {
  const parsed = db
    .select()
    .from(profiles)
    .where(isNull(profiles.deletedAt))
    .all()
    .map((p) => ({ id: p.id, prefs: parsePreferences(p.preferences) }));
  return (title) => {
    const out = new Map<string, Preference>();
    for (const p of parsed) {
      const pref = p.prefs[title];
      if (pref) out.set(p.id, pref);
    }
    return out;
  };
}

/** Último día en que cada persona hizo cada tarea, en una sola consulta (D8). */
export function lastDoneByAll(db: Db): Map<string, Map<string, ISODate>> {
  const rows = db
    .select({
      taskId: completions.taskId,
      memberId: completionMembers.memberId,
      doneOn: max(completions.doneOn),
    })
    .from(completions)
    .innerJoin(completionMembers, eq(completionMembers.completionId, completions.id))
    .where(isNull(completions.deletedAt))
    .groupBy(completions.taskId, completionMembers.memberId)
    .all();
  const out = new Map<string, Map<string, ISODate>>();
  for (const r of rows) {
    if (!r.doneOn) continue;
    const byMember = out.get(r.taskId) ?? new Map<string, ISODate>();
    byMember.set(r.memberId, r.doneOn);
    out.set(r.taskId, byMember);
  }
  return out;
}

/** Último día en que cada persona hizo una tarea. */
export function lastDoneBy(db: Db, taskId: string): Map<string, ISODate> {
  const rows = db
    .select({ memberId: completionMembers.memberId, doneOn: completions.doneOn })
    .from(completions)
    .innerJoin(completionMembers, eq(completionMembers.completionId, completions.id))
    .where(and(eq(completions.taskId, taskId), isNull(completions.deletedAt)))
    .all();
  const out = new Map<string, ISODate>();
  for (const r of rows) {
    if ((out.get(r.memberId) ?? '') < r.doneOn) out.set(r.memberId, r.doneOn);
  }
  return out;
}

/** Responsable que le corresponde a una tarea según su modo (null en las conjuntas). */
function computeAssignee(
  db: Db,
  task: typeof tasks.$inferSelect,
  activeIds: string[],
  loads: Map<string, number>,
  world?: AssignWorld,
  routineOwner: string | null = world?.routineOwner(task.id) ?? null,
): string | null {
  if (task.mode === 'joint') return null;
  // Elegida a mano en el reparto de la semana para esta vez (si esa persona está).
  const planned = plannedOverride(db, task);
  if (planned && activeIds.includes(planned.memberId)) return planned.memberId;
  if (task.mode === 'fixed' && task.fixedMemberId && activeIds.includes(task.fixedMemberId)) {
    return task.fixedMemberId;
  }
  // «Quién puede hacerla» (0.101, SB6): solo entre esas personas; si no está ninguna, sin nadie.
  const candidates = eligibleAmong(activeIds, task.eligibleMemberIds);
  // En la rutina de una persona (RV2): suya, si ese día está.
  if (routineOwner && candidates.includes(routineOwner)) return routineOwner;
  return pickAssignee(
    candidates,
    loads,
    lastDoneBy(db, task.id),
    preferencesFor(db, task.title),
    world?.context(task),
  );
}

/**
 * Carga para decidir (RA2, RV4): lo hecho en 7 días más lo ya asignado para los próximos 7.
 * Con un porcentaje acordado (0.99, QE3), dividida por el peso de cada persona.
 */
export function decisionLoads(db: Db, today: ISODate, world: AssignWorld, exceptTaskId?: string) {
  const loads = currentLoads(db, today, DECISION_DONE_DAYS);
  for (const [id, extra] of world.forecast(exceptTaskId)) {
    if (loads.has(id)) loads.set(id, loads.get(id)! + extra);
  }
  return weighLoads(loads, loadWeights(db, [...loads.keys()]));
}

/** Cambia el responsable; con uno nuevo, la tarea deja de estar pendiente del hogar. */
function setAssigned(
  db: Db,
  taskId: string,
  memberId: string | null,
  now: Date,
  openToAll = false,
  byHand = false,
  autoOn: string | null = null,
) {
  db.update(tasks)
    .set({ assignedMemberId: memberId, openToAll, byHand, autoOn, updatedAt: now.toISOString() })
    .where(eq(tasks.id, taskId))
    .run();
}

/** Deja la tarea sin responsable, para quien pueda (petición rechazada o caducada). */
export function openToHousehold(db: Db, taskId: string, now: Date) {
  setAssigned(db, taskId, null, now, true);
}

/** Vuelve a asignar una tarea (tras completarla o cambiar su modo). */
export function reassignTask(db: Db, taskId: string, today: ISODate, now: Date) {
  const task = db.select().from(tasks).where(eq(tasks.id, taskId)).get();
  if (!task || task.deletedAt) return;
  const presentOn = presenceLookup(db);
  const world = buildAssignWorld(db, today);
  // Quien estará el día que vuelve a tocar (RV1); si ese día no hay nadie, quien está hoy.
  const day = world.dayOf(taskId);
  const onDay = presentOn(day, windowOn(task, day));
  const activeIds = onDay.length > 0 ? onDay : presentOn(today);
  if (activeIds.length === 0) return;
  const next = computeAssignee(db, task, activeIds, decisionLoads(db, today, world, taskId), world);
  if (next !== task.assignedMemberId || task.openToAll || task.byHand) {
    setAssigned(db, taskId, next, now);
  }
}

/**
 * Asigna las tareas que no tienen responsable válido (nuevas, de alguien que salió del
 * hogar o con el modo cambiado). No toca las que ya tienen uno: la rotación cambia al completar.
 */
export function assignPending(db: Db, today: ISODate, now: Date): number {
  // Quien está ausente no recibe tareas; a la vuelta, sus fijas vuelven a él.
  const presentOn = presenceLookup(db);
  const todayIds = presentOn(today);
  if (todayIds.length === 0) return 0;
  const partial = absenceList(db).some(isPartial);
  const owners = routineOwners(db);
  const inHousehold = new Set(activeMembers(db).map((m) => m.id));
  // El contexto (carga prevista, habitaciones, tipos) solo se calcula si hace falta decidir.
  const lazy: { ctx: { world: AssignWorld; loads: Map<string, number> } | null } = { ctx: null };
  const ensure = () => {
    if (!lazy.ctx) {
      const world = buildAssignWorld(db, today);
      lazy.ctx = { world, loads: decisionLoads(db, today, world) };
    }
    return lazy.ctx;
  };
  let changed = 0;
  const rows = db.select().from(tasks).where(isNull(tasks.deletedAt)).all();
  for (const task of rows) {
    // Pendiente del hogar: se queda sin responsable hasta que alguien la haga o se la quede.
    if (task.openToAll && task.mode !== 'joint') continue;
    // Quien está hoy; si quien la tiene está fuera hoy, quien estará el día que toca (RV1).
    let activeIds = todayIds;
    if (
      task.mode !== 'joint' &&
      task.assignedMemberId &&
      !todayIds.includes(task.assignedMemberId) &&
      inHousehold.has(task.assignedMemberId)
    ) {
      const day = ensure().world.dayOf(task.id);
      const onDay = presentOn(day, windowOn(task, day));
      if (onDay.length > 0) activeIds = onDay;
    } else if (
      partial &&
      task.mode !== 'joint' &&
      (task.dayPart !== null || task.pinnedMinutes !== null)
    ) {
      // Ausencias por horas (0.96, AH2): quien esté a la hora o en el momento de la tarea.
      const day = ensure().world.dayOf(task.id);
      const window = windowOn(task, day);
      if (window) {
        const onDay = presentOn(day, window);
        if (onDay.length > 0) activeIds = onDay;
      }
    }
    const owner = task.mode === 'rotating' && !task.byHand ? (owners.get(task.id) ?? null) : null;
    const valid =
      task.mode === 'joint'
        ? task.assignedMemberId === null
        : task.assignedMemberId !== null &&
          activeIds.includes(task.assignedMemberId) &&
          (task.mode !== 'fixed' ||
            !task.fixedMemberId ||
            !activeIds.includes(task.fixedMemberId) ||
            task.assignedMemberId === task.fixedMemberId) &&
          // En la rutina de una persona que está (RV2), es suya.
          (!owner || !activeIds.includes(owner) || task.assignedMemberId === owner);
    if (valid) {
      // Un cambio a mano del reparto, hecho después de la última asignación, manda.
      const planned = task.mode === 'joint' ? null : plannedOverride(db, task);
      if (
        planned &&
        planned.updatedAt > task.updatedAt &&
        planned.memberId !== task.assignedMemberId &&
        activeIds.includes(planned.memberId)
      ) {
        setAssigned(db, task.id, planned.memberId, now);
        lazy.ctx?.world.assign(task.id, planned.memberId);
        changed++;
      }
      continue;
    }
    const ctx = ensure();
    const next = computeAssignee(db, task, activeIds, ctx.loads, ctx.world, owner);
    ctx.world.assign(task.id, next);
    if (next !== task.assignedMemberId) {
      setAssigned(db, task.id, next, now);
      changed++;
    }
    // Lo que se le acaba de dar cuenta para la siguiente: si no, al repartir varias a la vez
    // (hogar nuevo, alguien que se une o vuelve) todas irían a la misma persona.
    if (next && task.mode !== 'joint') {
      ctx.loads.set(
        next,
        (ctx.loads.get(next) ?? 0) +
          recordLoad({ minutes: task.estMinutes, intensity: task.intensity as 1 | 2 | 3 }),
      );
    }
  }
  return changed;
}

/**
 * Reasignar a mano una tarea (espec. M6): manda hasta que se complete. Queda marcada (0.84)
 * para que el ajuste automático diario no la mueva.
 */
export function setAssignee(db: Db, taskId: string, memberId: string, now: Date) {
  setAssigned(db, taskId, memberId, now, false, true);
}

/**
 * El reparto (ajuste diario o «Recalcular reparto», 0.84) cambia el responsable sin marcarlo
 * como elegido a mano. El ajuste diario apunta el día (0.86, RV6: «Nueva para ti»).
 */
export function autoAssign(
  db: Db,
  taskId: string,
  memberId: string,
  now: Date,
  autoOn: ISODate | null = null,
) {
  setAssigned(db, taskId, memberId, now, false, false, autoOn);
}

/** Cambia quién puede hacerla (0.101, SB6) y la reasigna. `null` = todas las personas. */
export function setTaskEligible(
  db: Db,
  taskId: string,
  eligible: string | null,
  today: ISODate,
  now: Date,
) {
  db.update(tasks)
    .set({ eligibleMemberIds: eligible, updatedAt: now.toISOString() })
    .where(eq(tasks.id, taskId))
    .run();
  reassignTask(db, taskId, today, now);
}

/** Cambia el modo de reparto de una tarea y la reasigna. */
export function setTaskMode(
  db: Db,
  taskId: string,
  mode: TaskMode,
  fixedMemberId: string | null,
  today: ISODate,
  now: Date,
) {
  db.update(tasks)
    .set({
      mode,
      fixedMemberId: mode === 'fixed' ? fixedMemberId : null,
      updatedAt: now.toISOString(),
    })
    .where(eq(tasks.id, taskId))
    .run();
  reassignTask(db, taskId, today, now);
}

/**
 * Saca a una persona del hogar. Su historial se conserva; sus tareas fijas pasan a
 * rotar y las que tenía asignadas se reparten de nuevo.
 */
export function removeMember(db: Db, memberId: string, today: ISODate, now: Date) {
  const iso = now.toISOString();
  db.transaction((tx) => {
    tx.update(members)
      .set({ deletedAt: iso, updatedAt: iso })
      .where(eq(members.id, memberId))
      .run();
    tx.update(tasks)
      .set({ mode: 'rotating', fixedMemberId: null, updatedAt: iso })
      .where(and(eq(tasks.fixedMemberId, memberId), isNull(tasks.deletedAt)))
      .run();
  });
  assignPending(db, today, now);
}

/** Ids de las personas que participan en una conjunta (las que están ese día). */
export function jointParticipants(db: Db, today?: ISODate): string[] {
  return (today ? availableMembers(db, today) : activeMembers(db)).map((m) => m.id);
}
