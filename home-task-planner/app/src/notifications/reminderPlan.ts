import { splitByAssignee, type RoutineView, type TaskView } from '@/db/views';
import { onVacation, type Absence } from '@/domain/absences';
import { startOfWeek } from '@/domain/calendar';
import { addDays, toISODate, type ISODate } from '@/domain/dates';
import { forecastTasks } from '@/domain/forecast';
import { planReminders, type PlannedReminder, type ReminderMode } from '@/domain/reminders';
import type { HistoryRecord } from '@/domain/stats';
import { weeklyNoticeAt, weeklyNoticeText, weeklySummary } from '@/domain/weekly';
import { toForecastTask } from '@/ui/calendar/model';

type PlanRoutine = Parameters<typeof planReminders>[0]['routine'];

export type ReminderInputs = {
  today: ISODate;
  now: Date;
  views: TaskView[];
  me: { id: string; defaultReminderMinutes: number | null };
  people: { id: string; name: string }[];
  reminders: { memberId: string; taskId: string; timeMinutes: number }[];
  routines: RoutineView[];
  absences: Absence[];
  profile: PlanRoutine;
  weeklyOff: boolean;
  mode: ReminderMode;
  digestMinutes: number | null;
  /** Lo hecho la semana del resumen del domingo y la anterior (`weeklyHistoryRange`). */
  history: HistoryRecord[];
  /** Tareas silenciadas en este móvil (0.95, QD3): no avisan. */
  muted?: string[];
};

/** La semana cuyo resumen se avisa el domingo que viene (o hoy, si es domingo antes de las 19). */
export function weeklyHistoryRange(today: ISODate): { noticeAt: Date; from: ISODate; to: ISODate } {
  const noticeAt = weeklyNoticeAt(new Date(`${today}T00:00:00`));
  const week = startOfWeek(toISODate(noticeAt));
  return { noticeAt, from: addDays(week, -7), to: addDays(week, 6) };
}

/** El aviso del resumen del domingo, o null si está desactivado o de vacaciones. */
export function weeklyReminder(i: ReminderInputs): PlannedReminder | null {
  const { noticeAt } = weeklyHistoryRange(i.today);
  if (i.weeklyOff || onVacation(i.absences, toISODate(noticeAt))) return null;
  const week = startOfWeek(toISODate(noticeAt));
  const ids = i.people.map((p) => p.id);
  const nextStart = addDays(week, 7);
  const next = forecastTasks(
    i.views.map(toForecastTask),
    nextStart,
    addDays(nextStart, 6),
    i.today,
    {
      absences: i.absences,
      memberIds: ids,
    },
  );
  const text = weeklyNoticeText(
    weeklySummary(i.history, ids, week, next),
    new Map(i.people.map((p) => [p.id, p.name])),
  );
  return { id: `w:${week}`, kind: 'weekly', targetId: week, at: noticeAt, ...text };
}

/**
 * Los avisos de los próximos días (HU9.1): lo usan la app abierta (`NotificationBridge`) y la
 * tarea en segundo plano (0.82), para que programen exactamente lo mismo.
 */
export function buildReminderPlan(i: ReminderInputs): PlannedReminder[] {
  const { me } = i;
  const shared = i.people.length > 1;
  const muted = new Set(i.muted ?? []);
  const own = new Map(
    i.reminders.filter((r) => r.memberId === me.id).map((r) => [r.taskId, r.timeMinutes]),
  );
  const planned = planReminders({
    today: i.today,
    now: i.now,
    defaultMinutes: me.defaultReminderMinutes,
    memberId: me.id,
    absences: i.absences,
    routine: i.profile,
    mode: i.mode,
    digestMinutes: i.digestMinutes,
    // En un hogar compartido solo avisan las mías, las conjuntas y las aún sin nadie.
    // Las encadenadas que esperan a otra no avisan hasta que esa se hace.
    tasks: splitByAssignee(
      i.views.filter((v) => !v.waiting && !muted.has(v.id)),
      shared ? me.id : null,
    ).mine.map((v) => ({
      id: v.id,
      title: v.title,
      roomName: v.roomName,
      due: v.due,
      timeMinutes: own.get(v.id) ?? null,
      minutes: v.estMinutes,
      pinnedMinutes: v.pinnedDate === v.due ? v.pinnedMinutes : null,
    })),
    routines: i.routines
      .filter((r) => r.ownerMemberId === null || r.ownerMemberId === me.id)
      .map((r) => ({
        id: r.id,
        name: r.name,
        timeMinutes: r.timeMinutes,
        daysMask: r.daysMask,
        enabled: r.enabled,
        taskIds: r.tasks.map((t) => t.id),
      })),
  });
  const weekly = weeklyReminder(i);
  return weekly ? [...planned, weekly] : planned;
}
