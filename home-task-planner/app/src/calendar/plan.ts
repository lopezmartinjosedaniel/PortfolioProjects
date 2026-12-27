import type { TaskView } from '@/db/views';
import type { Absence } from '@/domain/absences';
import { calendarWindow, planCalendarEvents, type CalendarTaskInfo } from '@/domain/calendarSync';
import { chainedAfter } from '@/domain/chains';
import type { ISODate } from '@/domain/dates';
import { forecastTasks } from '@/domain/forecast';
import { toForecastTask } from '@/ui/calendar/model';

export type CalendarInputs = {
  today: ISODate;
  views: TaskView[];
  meId: string;
  people: { id: string }[];
  reminders: { memberId: string; taskId: string; timeMinutes: number }[];
  absences: Absence[];
};

/**
 * Los eventos que debe haber en el calendario del móvil (0.81): lo usan la app abierta
 * (`CalendarBridge`) y la tarea en segundo plano (0.82).
 */
export function desiredCalendarEvents(i: CalendarInputs) {
  const own = new Map(
    i.reminders.filter((r) => r.memberId === i.meId).map((r) => [r.taskId, r.timeMinutes]),
  );
  const info = new Map<string, CalendarTaskInfo>(
    i.views.map((v) => [
      v.id,
      {
        title: v.title,
        roomName: v.roomName,
        timeMinutes: own.get(v.id) ?? null,
        nextTitle: chainedAfter(i.views, v.id)[0]?.title ?? null,
      },
    ]),
  );
  const [from, to] = calendarWindow(i.today);
  // Las que esperan a otra no tienen fecha hasta que la anterior se hace.
  const occurrences = forecastTasks(
    i.views.filter((v) => !v.waiting && !v.doneTodayId).map(toForecastTask),
    from,
    to,
    i.today,
    { absences: i.absences, memberIds: i.people.map((p) => p.id) },
  );
  return planCalendarEvents({
    occurrences,
    info,
    meId: i.meId,
    shared: i.people.length > 1,
    today: i.today,
  });
}
