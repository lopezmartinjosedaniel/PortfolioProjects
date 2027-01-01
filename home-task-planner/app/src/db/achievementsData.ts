import { asc, isNull, sql } from 'drizzle-orm';

import { deepState } from './deepClean';
import {
  activityBest,
  activitySeries,
  cumulative,
  dayStates,
  FAMILIES,
  houseWeekEnds,
  levelDates,
  perfectWeekEnds,
  routineDays,
  runSeries,
  weekDots,
  type WeekDot,
  demoFrom,
  demoTotals,
  parseDemo,
  type DemoValues,
  MAX_DAYS,
  progress,
  runs,
  type FamilyProgress,
  type TaskHistory,
  type Totals,
} from '@/domain/achievements';
import { addDays, type ISODate } from '@/domain/dates';

import { getHousehold } from './repo';
import { getLocal, loadAbsences, setLocal } from './personalRepo';
import { tasksQuery } from './queries';
import { completionMembers, completions, members, routines, routineTasks } from './schema';
import type { Db } from './types';

/** Ajustes de este móvil para el modo de prueba de logros. */
export const ACHIEVEMENTS_DEMO_KEY = 'logros.prueba';
export const ACHIEVEMENTS_SEEN_KEY = 'logros.vistos';
/** Copia de los vistos reales mientras dura el modo de prueba. */
export const ACHIEVEMENTS_SEEN_BACKUP_KEY = 'logros.vistos.real';

/** Día en que se vio por primera vez cada nivel en este móvil (0.107): si no se puede saber por los registros. */
export const ACHIEVEMENTS_DATES_KEY = 'logros.fechas';

export type AchievementsData = {
  totals: Totals;
  list: FamilyProgress[];
  demo: boolean;
  /** Los 7 días de esta semana para la racha (0.107, LG1 A). */
  week: { day: ISODate; dot: WeekDot }[];
  /** Día de cada nivel conseguido («aldia:7» → día), si se sabe (LG2 A, GM4 A). */
  dates: Record<string, ISODate>;
  /** Cuándo se creó el hogar (GM4 A). */
  since: ISODate | null;
};

/** Tareas con sus registros (del más antiguo al más nuevo) y todos los registros. */
export function loadHistory(db: Db) {
  const done = db
    .select({
      taskId: completions.taskId,
      doneOn: completions.doneOn,
      minutes: completions.minutes,
      prevPostponedUntil: completions.prevPostponedUntil,
      prevPinnedDate: completions.prevPinnedDate,
    })
    .from(completions)
    .where(isNull(completions.deletedAt))
    .orderBy(asc(completions.doneOn))
    .all();
  const byTask = new Map<string, TaskHistory['completions']>();
  for (const c of done) {
    const list = byTask.get(c.taskId) ?? [];
    list.push(c);
    byTask.set(c.taskId, list);
  }
  const rows = tasksQuery(db).all();
  const tasks: TaskHistory[] = rows.map((t) => ({
    id: t.id,
    startDate: t.startDate,
    frequencyDays: t.frequencyDays,
    oneOff: t.oneOff === true,
    postponedUntil: t.postponedUntil,
    pinnedDate: t.pinnedDate,
    completions: byTask.get(t.id) ?? [],
  }));
  return { tasks, done, rows };
}

/** Logros del hogar con todo el historial del móvil (hasta ayer: hoy aún no ha acabado). */
// Hoy, el vigilante de logros y el widget la piden a la vez tras cada cambio (D8): se guarda la
// última y se reutiliza mientras no se haya escrito nada en la base de datos. total_changes()
// cuenta todas las filas cambiadas por la conexión (la app solo abre una).
let cached: { db: Db; key: string; value: AchievementsData } | null = null;

function writeCount(db: Db): number {
  const rows = db.all(sql`SELECT total_changes() AS n`) as { n: number }[];
  return rows[0]?.n ?? -1;
}

export function achievementsData(db: Db, today: ISODate): AchievementsData {
  const key = `${today}|${writeCount(db)}`;
  if (cached && cached.db === db && cached.key === key) return cached.value;
  const value = computeAchievements(db, today);
  cached = { db, key, value };
  return value;
}

/** El cálculo si ya está hecho para este estado de la base (sin calcular); si no, null. */
export function cachedAchievements(db: Db, today: ISODate): AchievementsData | null {
  return cached && cached.db === db && cached.key === `${today}|${writeCount(db)}`
    ? cached.value
    : null;
}

function computeAchievements(db: Db, today: ISODate): AchievementsData {
  // Modo de prueba: no se lee ni se escribe nada del historial, solo se simulan los valores.
  const demo = parseDemo(getLocal(db, ACHIEVEMENTS_DEMO_KEY));
  if (demo) {
    const totals = demoTotals(demo);
    return {
      totals,
      list: progress(totals),
      demo: true,
      week: weekDots(new Map(), [], today),
      dates: {},
      since: null,
    };
  }
  const { tasks, done, rows } = loadHistory(db);
  const to = addDays(today, -1);
  const first = tasks.map((t) => t.startDate).sort()[0] ?? today;
  const limit = addDays(today, -MAX_DAYS);
  const from = first > limit ? first : limit;
  const states = from <= to ? dayStates(tasks, loadAbsences(db), from, to) : new Map();
  const { series: runLine, rests } = runSeries(states);
  const extra = extraTotals(db, rows, today);
  const weekEnds = perfectWeekEnds(states);
  const totals: Totals = {
    runs: runs(states),
    activityBest: activityBest(done.map((c) => c.doneOn)),
    completions: done.length,
    minutes: done.reduce((s, c) => s + c.minutes, 0),
    deepCleans: deepState(db).done,
    helped: extra.helped.length,
    thanks: extra.thanks.reduce((s, [, n]) => s + n, 0),
    houseWeeks: extra.houseWeeks.length,
    care: extra.care.length,
    routines: extra.routines.length,
  };
  const shared =
    db.select({ id: members.id }).from(members).where(isNull(members.deletedAt)).all().length > 1;
  const list = progress(totals, shared);
  // Día de cada nivel: por los registros cuando se puede; si no, el día en que se vio aquí.
  const ones = (days: ISODate[]) => cumulative(days.map((d) => [d, 1] as [ISODate, number]));
  const series: Record<string, [ISODate, number][]> = {
    aldia: runLine,
    semanas: ones(weekEnds),
    constancia: activitySeries(done.map((c) => c.doneOn)),
    tareas: ones(done.map((c) => c.doneOn)),
    horas: cumulative(done.map((c) => [c.doneOn, c.minutes / 60] as [ISODate, number])),
    mano: ones(extra.helped),
    gracias: cumulative(extra.thanks),
    casa: ones(extra.houseWeeks),
    cuidar: ones(extra.care),
    rutinas: ones(extra.routines),
  };
  const seen = parseDates(getLocal(db, ACHIEVEMENTS_DATES_KEY));
  const dates: Record<string, ISODate> = {};
  for (const f of FAMILIES) {
    const found = series[f.id] ? levelDates(f.levels, series[f.id]) : f.levels.map(() => null);
    f.levels.forEach((l, i) => {
      const id = `${f.id}:${l}`;
      const d = found[i] ?? seen[id];
      if (d && familyReached(list, f.id, l)) dates[id] = d;
    });
  }
  const created = getHousehold(db)?.createdAt?.slice(0, 10) ?? null;
  return {
    totals,
    list,
    demo: false,
    week: weekDots(states, rests, today),
    dates,
    since: created && /^\d{4}-\d{2}-\d{2}$/.test(created) ? created : null,
  };
}

const familyReached = (list: FamilyProgress[], id: string, level: number) =>
  (list.find((p) => p.family.id === id)?.value ?? 0) >= level;

export function parseDates(raw: string | null): Record<string, ISODate> {
  if (!raw) return {};
  try {
    const v = JSON.parse(raw) as unknown;
    if (!v || typeof v !== 'object') return {};
    return Object.fromEntries(
      Object.entries(v as Record<string, unknown>).filter(
        ([k, d]) =>
          /^[a-z]+:\d+$/.test(k) && typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d),
      ),
    ) as Record<string, ISODate>;
  } catch {
    return {};
  }
}

/** Apunta el día en que se vio cada nivel nuevo (lo llama el vigilante de logros). */
export function noteAchievementDates(db: Db, ids: string[], today: ISODate) {
  if (ids.length === 0) return;
  const seen = parseDates(getLocal(db, ACHIEVEMENTS_DATES_KEY));
  let changed = false;
  for (const id of ids) {
    if (!seen[id]) {
      seen[id] = today;
      changed = true;
    }
  }
  if (changed) setLocal(db, ACHIEVEMENTS_DATES_KEY, JSON.stringify(seen));
}

/**
 * Lo que cuentan los logros nuevos (0.107, GM5 A), como días (uno por suceso): tareas hechas por
 * quien no le tocaba, «gracias» (con su número), semanas con toda la casa, revisiones de
 * mantenimiento y rutinas acabadas.
 */
type TaskRows = ReturnType<ReturnType<typeof tasksQuery>['all']>;

function extraTotals(db: Db, rows: TaskRows, today: ISODate) {
  const all = db
    .select({
      id: completions.id,
      taskId: completions.taskId,
      doneOn: completions.doneOn,
      prev: completions.prevAssignedMemberId,
      thanks: completions.thanks,
    })
    .from(completions)
    .where(isNull(completions.deletedAt))
    .all();
  const doers = new Map<string, Set<string>>();
  for (const m of db
    .select({ c: completionMembers.completionId, m: completionMembers.memberId })
    .from(completionMembers)
    .all()) {
    if (!doers.has(m.c)) doers.set(m.c, new Set());
    doers.get(m.c)!.add(m.m);
  }
  const taskById = new Map(rows.map((t) => [t.id, t]));
  const helped = all
    .filter((c) => c.prev && doers.has(c.id) && !doers.get(c.id)!.has(c.prev))
    .map((c) => c.doneOn);
  const thanks: [ISODate, number][] = [];
  for (const c of all) {
    if (!c.thanks) continue;
    try {
      const v = JSON.parse(c.thanks) as unknown;
      if (Array.isArray(v) && v.length) thanks.push([c.doneOn, v.length]);
    } catch {
      // Un valor raro no cuenta.
    }
  }
  const recurring = rows.filter((t) => t.oneOff !== true && !t.wholeHouse);
  const rooms = [...new Set(recurring.map((t) => t.roomId))];
  const houseWeeks = houseWeekEnds(
    all
      .filter((c) => taskById.has(c.taskId))
      .map((c) => ({ doneOn: c.doneOn, roomId: taskById.get(c.taskId)!.roomId })),
    rooms,
    today,
  );
  const care = all.filter((c) => taskById.get(c.taskId)?.applianceId).map((c) => c.doneOn);
  const doneByTask = new Map<string, Set<ISODate>>();
  for (const c of all) {
    if (!doneByTask.has(c.taskId)) doneByTask.set(c.taskId, new Set());
    doneByTask.get(c.taskId)!.add(c.doneOn);
  }
  const live = new Set(
    db
      .select({ id: routines.id })
      .from(routines)
      .where(isNull(routines.deletedAt))
      .all()
      .map((r) => r.id),
  );
  const byRoutine = new Map<string, string[]>();
  for (const rt of db
    .select({ r: routineTasks.routineId, t: routineTasks.taskId })
    .from(routineTasks)
    .where(isNull(routineTasks.deletedAt))
    .all()) {
    if (!live.has(rt.r)) continue;
    if (!byRoutine.has(rt.r)) byRoutine.set(rt.r, []);
    byRoutine.get(rt.r)!.push(rt.t);
  }
  const routinesDone = routineDays(
    [...byRoutine.values()].map((taskIds) => ({ taskIds })),
    doneByTask,
  );
  return { helped, thanks, houseWeeks, care, routines: routinesDone };
}

/** Entra en el modo de prueba partiendo de los valores reales y guarda los logros vistos. */
export function startAchievementsDemo(db: Db, today: ISODate) {
  const real = achievementsData(db, today);
  if (real.demo) return;
  setLocal(db, ACHIEVEMENTS_SEEN_BACKUP_KEY, getLocal(db, ACHIEVEMENTS_SEEN_KEY) ?? '');
  setLocal(db, ACHIEVEMENTS_DEMO_KEY, JSON.stringify(demoFrom(real.list)));
}

export function setAchievementsDemo(db: Db, values: DemoValues) {
  setLocal(db, ACHIEVEMENTS_DEMO_KEY, JSON.stringify(values));
}

/** Sale del modo de prueba y deja los logros vistos como estaban antes. */
export function stopAchievementsDemo(db: Db) {
  const backup = getLocal(db, ACHIEVEMENTS_SEEN_BACKUP_KEY);
  setLocal(db, ACHIEVEMENTS_SEEN_KEY, backup ? backup : null);
  setLocal(db, ACHIEVEMENTS_SEEN_BACKUP_KEY, null);
  setLocal(db, ACHIEVEMENTS_DEMO_KEY, null);
}
