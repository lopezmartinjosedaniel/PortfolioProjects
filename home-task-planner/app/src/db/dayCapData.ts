import type { Absence } from '@/domain/absences';
import { addDays, type ISODate } from '@/domain/dates';
import { minutesOf, type CapTask } from '@/domain/dayCap';
import { forecastTasks } from '@/domain/forecast';
import { toForecastTask } from '@/ui/calendar/model';

import { splitByAssignee, todayLists, type TaskView } from './views';

/**
 * Lo mío de hoy y mi carga prevista de los próximos 6 días (0.94, QC2). Cuenta lo asignado a mí
 * y lo conjunto; lo que aún no tiene a nadie cuenta como mío hoy (como en Hoy), no en los
 * días siguientes.
 */
export function myCapState(
  views: TaskView[],
  meId: string | null,
  today: ISODate,
  absences: Absence[],
  memberIds: string[],
): { mine: (CapTask & TaskView)[]; minutes: number; load: Map<ISODate, number> } {
  const l = todayLists(views);
  const mine = splitByAssignee([...l.overdue, ...l.today], meId).mine;
  const occ = forecastTasks(
    views.map(toForecastTask),
    addDays(today, 1),
    addDays(today, 6),
    today,
    {
      absences,
      memberIds,
    },
  );
  const load = new Map<ISODate, number>();
  for (const o of occ) {
    const counts =
      o.who.kind === 'joint' ||
      meId === null ||
      (o.who.kind === 'member' && o.who.memberId === meId);
    if (counts) load.set(o.date, (load.get(o.date) ?? 0) + o.estMinutes);
  }
  const capTasks = mine.map((v) => ({
    ...v,
    status: v.status,
    recurrence: v.recurrence ?? null,
  })) as (CapTask & TaskView)[];
  return { mine: capTasks, minutes: minutesOf(mine), load };
}
