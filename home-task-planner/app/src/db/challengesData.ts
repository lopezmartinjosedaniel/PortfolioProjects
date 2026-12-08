import { dayStates } from '@/domain/achievements';
import { challengesFrom, evaluateChallenges, type Challenge } from '@/domain/challenges';
import { addDays, type ISODate } from '@/domain/dates';

import { loadHistory } from './achievementsData';
import { loadAbsences } from './personalRepo';
import type { Db } from './types';

/** Retos de hoy, de esta semana y de este mes. `todayClear`: sin vencidas ni pendientes hoy. */
export function challengesData(db: Db, today: ISODate, todayClear: boolean): Challenge[] {
  const { tasks, done, rows } = loadHistory(db);
  const from = challengesFrom(today);
  const roomOf = new Map(rows.map((t) => [t.id, t.roomId]));
  const recurring = rows.filter((t) => t.oneOff !== true);
  const yesterday = addDays(today, -1);
  return evaluateChallenges({
    today,
    records: done
      .filter((c) => c.doneOn >= from && c.doneOn <= today && roomOf.has(c.taskId))
      .map((c) => ({ doneOn: c.doneOn, minutes: c.minutes, roomId: roomOf.get(c.taskId)! })),
    tasks: recurring.map((t) => ({
      frequencyDays: t.frequencyDays,
      estMinutes: t.estMinutes,
      roomId: t.roomId,
    })),
    todayClear,
    dayStates: from <= yesterday ? dayStates(tasks, loadAbsences(db), from, yesterday) : new Map(),
  });
}
