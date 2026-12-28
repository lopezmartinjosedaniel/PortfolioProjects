import { eq, isNull } from 'drizzle-orm';

import { MUTED_TASKS_KEY, parseMuted } from '@/domain/mutedTasks';
import { getLocal, loadAbsences } from '@/db/personalRepo';
import {
  doneOnQuery,
  historyQuery,
  lastDoneQuery,
  lastSkipQuery,
  remindersQuery,
  roomsQuery,
  routinesQuery,
  routineTasksQuery,
  tasksQuery,
} from '@/db/queries';
import { getMe } from '@/db/repo';
import { members, profiles } from '@/db/schema';
import type { Db } from '@/db/types';
import { buildRoutineViews, buildTaskViews, groupHistory } from '@/db/views';
import type { CalendarInputs } from '@/calendar/plan';
import type { ISODate } from '@/domain/dates';
import { parseReminderMode } from '@/domain/reminders';
import { DIGEST_TIME_KEY, parseDigestMinutes, REMINDER_MODE_KEY } from '@/lib/reminderMode';
import { WEEKLY_NOTICE_KEY } from '@/lib/weeklyNotice';
import { weeklyHistoryRange, type ReminderInputs } from '@/notifications/reminderPlan';

/**
 * Lo mismo que leen los avisos y el calendario con la app abierta, pero de una vez y sin React,
 * para la tarea en segundo plano (0.82). Null si el móvil no tiene hogar.
 */
export function loadPlanInputs(
  db: Db,
  today: ISODate,
  now: Date,
): { reminders: ReminderInputs; calendar: CalendarInputs } | null {
  const me = getMe(db);
  if (!me) return null;
  const absences = loadAbsences(db);
  const views = buildTaskViews({
    tasks: tasksQuery(db).all(),
    rooms: roomsQuery(db).all(),
    lastDone: lastDoneQuery(db).all(),
    skips: lastSkipQuery(db).all(),
    doneToday: doneOnQuery(db, today).all(),
    today,
    absences,
  });
  const people = db
    .select()
    .from(members)
    .where(isNull(members.deletedAt))
    .orderBy(members.createdAt, members.id)
    .all();
  const reminderRows = remindersQuery(db).all();
  const routines = buildRoutineViews(
    routinesQuery(db).all(),
    routineTasksQuery(db).all(),
    views,
    today,
  );
  const profile = db.select().from(profiles).where(eq(profiles.id, me.id)).get() ?? null;
  const range = weeklyHistoryRange(today);
  return {
    reminders: {
      today,
      now,
      views,
      me,
      people,
      reminders: reminderRows,
      routines,
      absences,
      profile: profile && !profile.deletedAt ? profile : null,
      weeklyOff: getLocal(db, WEEKLY_NOTICE_KEY) === 'off',
      mode: parseReminderMode(getLocal(db, REMINDER_MODE_KEY)),
      digestMinutes: parseDigestMinutes(getLocal(db, DIGEST_TIME_KEY)),
      history: groupHistory(historyQuery(db, range.from, range.to).all()),
      muted: parseMuted(getLocal(db, MUTED_TASKS_KEY)),
    },
    calendar: { today, views, meId: me.id, people, reminders: reminderRows, absences },
  };
}
