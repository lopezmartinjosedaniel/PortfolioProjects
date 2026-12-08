import { asc, isNull } from 'drizzle-orm';

import {
  activityBest,
  dayStates,
  MAX_DAYS,
  progress,
  runs,
  type FamilyProgress,
  type TaskHistory,
  type Totals,
} from '@/domain/achievements';
import { addDays, type ISODate } from '@/domain/dates';

import { loadAbsences } from './personalRepo';
import { tasksQuery } from './queries';
import { completions } from './schema';
import type { Db } from './types';

export type AchievementsData = { totals: Totals; list: FamilyProgress[] };

/** Logros del hogar con todo el historial del móvil (hasta ayer: hoy aún no ha acabado). */
export function achievementsData(db: Db, today: ISODate): AchievementsData {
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
  const tasks: TaskHistory[] = tasksQuery(db)
    .all()
    .map((t) => ({
      id: t.id,
      startDate: t.startDate,
      frequencyDays: t.frequencyDays,
      oneOff: t.oneOff === true,
      postponedUntil: t.postponedUntil,
      pinnedDate: t.pinnedDate,
      completions: byTask.get(t.id) ?? [],
    }));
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
  };
  return { totals, list: progress(totals) };
}
