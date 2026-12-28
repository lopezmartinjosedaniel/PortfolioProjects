import { isNull } from 'drizzle-orm';

import type { ISODate } from '@/domain/dates';
import {
  parseDismissed,
  realFrequencyChanges,
  realInterval,
  REAL_FREQ_DISMISSED_KEY,
  type RealFreqChange,
} from '@/domain/realFrequency';

import { getLocal, setLocal } from './personalRepo';
import { applyRebalance, weekRebalance } from './rebalance';
import { activeMembers, autoAssign } from './sharing';
import { updateTask } from './repo';
import { completions, tasks } from './schema';
import type { Db } from './types';

function doneDaysByTask(db: Db): Map<string, ISODate[]> {
  const map = new Map<string, ISODate[]>();
  const rows = db
    .select({ taskId: completions.taskId, doneOn: completions.doneOn })
    .from(completions)
    .where(isNull(completions.deletedAt))
    .all();
  for (const r of rows) {
    const list = map.get(r.taskId) ?? [];
    list.push(r.doneOn as ISODate);
    map.set(r.taskId, list);
  }
  return map;
}

/** Lo que se propone ahora (sin lo que se dejó así hace poco). */
export function realFrequencyList(db: Db): RealFreqChange[] {
  const rows = db.select().from(tasks).where(isNull(tasks.deletedAt)).all();
  return realFrequencyChanges(
    rows.map((t) => ({
      id: t.id,
      title: t.title,
      frequencyDays: t.frequencyDays,
      oneOff: !!t.oneOff,
      recurrence: t.recurrence,
      afterTaskId: t.afterTaskId,
      season: t.season,
      paused: !!t.pausedAt,
    })),
    doneDaysByTask(db),
    parseDismissed(getLocal(db, REAL_FREQ_DISMISSED_KEY)),
  );
}

/** Ficha: cada cuánto se hace de verdad (null con menos de 4 hechas). */
export function realIntervalOf(db: Db, taskId: string): number | null {
  return realInterval(doneDaysByTask(db).get(taskId) ?? []);
}

/** «Dejarla así»: no se vuelve a proponer hasta 4 hechas más. */
export function dismissRealFrequency(db: Db, changes: RealFreqChange[]) {
  const map = parseDismissed(getLocal(db, REAL_FREQ_DISMISSED_KEY));
  for (const c of changes) map[c.id] = c.doneCount;
  setLocal(db, REAL_FREQ_DISMISSED_KEY, JSON.stringify(map));
}

export type RealFreqResult = {
  applied: number;
  /** Minutos de la semana por persona, antes y después (con varias personas). */
  loads: { memberId: string; name: string; before: number; after: number }[];
  undo: () => void;
};

/**
 * Aplica las frecuencias elegidas y recalcula el reparto de la semana con ellas (FR: lo que
 * cambia es la carga de cada uno, así que se ve antes → después). «Deshacer» deja todo como estaba.
 */
export function applyRealFrequency(
  db: Db,
  changes: RealFreqChange[],
  today: ISODate,
  now: Date,
): RealFreqResult {
  const members = activeMembers(db);
  const shared = members.length > 1;
  const before = shared ? weekRebalance(db, today).before : new Map<string, number>();
  for (const c of changes) updateTask(db, c.id, { frequencyDays: c.to }, now);
  const rebalance = shared ? weekRebalance(db, today) : null;
  if (rebalance) applyRebalance(db, rebalance, now);
  const moved = rebalance?.changes ?? [];
  return {
    applied: changes.length,
    loads: shared
      ? members.map((m) => ({
          memberId: m.id,
          name: m.name,
          before: Math.round(before.get(m.id) ?? 0),
          after: Math.round(rebalance!.after.get(m.id) ?? 0),
        }))
      : [],
    undo: () => {
      const at = new Date();
      for (const c of changes) updateTask(db, c.id, { frequencyDays: c.from }, at);
      for (const m of moved) if (m.from) autoAssign(db, m.taskId, m.from, at);
    },
  };
}
