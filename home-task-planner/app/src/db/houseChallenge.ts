import { eq, isNull } from 'drizzle-orm';

import { type ISODate } from '@/domain/dates';
import {
  challengeTarget,
  evaluateHouseChallenge,
  houseChallengeValue,
  HOUSE_CHALLENGES,
  parseHouseChallenge,
  type ChallengeTask,
  type HouseChallengeId,
  type HouseChallengeState,
} from '@/domain/houseChallenge';

import { tasksQuery } from './queries';
import { getHousehold } from './repo';
import { completions, householdSettings } from './schema';
import type { Db } from './types';

/** Reto del hogar (0.107, GM3 B): lo guardado en household_settings.house_challenge. */
function setting(db: Db) {
  const household = getHousehold(db);
  if (!household) return null;
  const row = db
    .select({ v: householdSettings.houseChallenge })
    .from(householdSettings)
    .where(eq(householdSettings.householdId, household.id))
    .get();
  return parseHouseChallenge(row?.v ?? null);
}

function challengeTasks(db: Db): ChallengeTask[] {
  return tasksQuery(db)
    .all()
    .map((t) => ({
      id: t.id,
      roomId: t.roomId,
      frequencyDays: t.frequencyDays,
      oneOff: t.oneOff === true,
      wholeHouse: !!t.wholeHouse,
      applianceId: t.applianceId ?? null,
    }));
}

export function houseChallengeState(db: Db, today: ISODate): HouseChallengeState | null {
  const s = setting(db);
  if (!s) return null;
  const records = db
    .select({ taskId: completions.taskId, doneOn: completions.doneOn })
    .from(completions)
    .where(isNull(completions.deletedAt))
    .all()
    .filter((r) => r.doneOn >= s.start);
  return evaluateHouseChallenge(s, challengeTasks(db), records, today);
}

/** Los retos que se pueden elegir en esta casa, con su meta. */
export function houseChallengeOptions(db: Db) {
  const tasks = challengeTasks(db);
  return HOUSE_CHALLENGES.map((def) => ({ def, target: challengeTarget(def.id, tasks) })).filter(
    (o) => o.target > 0,
  );
}

function save(db: Db, value: string | null, now: Date) {
  const household = getHousehold(db);
  if (!household) throw new Error('No hay hogar');
  const iso = now.toISOString();
  db.insert(householdSettings)
    .values({
      id: household.id,
      householdId: household.id,
      houseChallenge: value,
      createdAt: iso,
      updatedAt: iso,
    })
    .onConflictDoUpdate({
      target: householdSettings.id,
      set: { houseChallenge: value, updatedAt: iso },
    })
    .run();
}

/** Empieza un reto hoy (sustituye al que hubiera). */
export function startHouseChallenge(
  db: Db,
  id: HouseChallengeId,
  today: ISODate,
  now = new Date(),
) {
  save(db, houseChallengeValue({ id, start: today }), now);
}

export function clearHouseChallenge(db: Db, now = new Date()) {
  save(db, null, now);
}
