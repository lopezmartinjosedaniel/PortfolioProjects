import { asc, isNull, sql } from 'drizzle-orm';

import { deepState } from './deepClean';
import {
  activityBest,
  dayStates,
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

import { getLocal, loadAbsences, setLocal } from './personalRepo';
import { tasksQuery } from './queries';
import { completions } from './schema';
import type { Db } from './types';

/** Ajustes de este móvil para el modo de prueba de logros. */
export const ACHIEVEMENTS_DEMO_KEY = 'logros.prueba';
export const ACHIEVEMENTS_SEEN_KEY = 'logros.vistos';
/** Copia de los vistos reales mientras dura el modo de prueba. */
export const ACHIEVEMENTS_SEEN_BACKUP_KEY = 'logros.vistos.real';

export type AchievementsData = { totals: Totals; list: FamilyProgress[]; demo: boolean };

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

function computeAchievements(db: Db, today: ISODate): AchievementsData {
  // Modo de prueba: no se lee ni se escribe nada del historial, solo se simulan los valores.
  const demo = parseDemo(getLocal(db, ACHIEVEMENTS_DEMO_KEY));
  if (demo) {
    const totals = demoTotals(demo);
    return { totals, list: progress(totals), demo: true };
  }
  const { tasks, done } = loadHistory(db);
  const to = addDays(today, -1);
  const first = tasks.map((t) => t.startDate).sort()[0] ?? today;
  const limit = addDays(today, -MAX_DAYS);
  const from = first > limit ? first : limit;
  const states = from <= to ? dayStates(tasks, loadAbsences(db), from, to) : new Map();
  const totals: Totals = {
    runs: runs(states),
    activityBest: activityBest(done.map((c) => c.doneOn)),
    completions: done.length,
    minutes: done.reduce((s, c) => s + c.minutes, 0),
    deepCleans: deepState(db).done,
  };
  return { totals, list: progress(totals), demo: false };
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
