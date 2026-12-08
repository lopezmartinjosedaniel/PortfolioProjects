import { isAway, type Absence } from './absences';
import { addDays, diffDays, type ISODate } from './dates';
import { quietAdjust, type DailyRoutine } from './profile';
import { atTime, maskIncludes, type DayMinutes, type DaysMask } from './time';

export type ReminderTask = {
  id: string;
  title: string;
  roomName: string;
  /** Fecha en la que toca (ya tiene en cuenta aplazamientos). */
  due: ISODate;
  /** Hora propia de aviso para esta persona; null = usar la hora por defecto. */
  timeMinutes: DayMinutes | null;
  /** Hora fijada en el calendario para el día `due`: ese día avisa a esa hora. */
  pinnedMinutes?: DayMinutes | null;
};

export type ReminderRoutine = {
  id: string;
  name: string;
  timeMinutes: DayMinutes | null;
  daysMask: DaysMask;
  enabled: boolean;
  /** Tareas en orden. */
  taskIds: string[];
};

export type PlannedReminder = {
  /** Identificador estable: «t:<tarea>:<día>», «r:<rutina>:<día>» o «w:<lunes>» (resumen). */
  id: string;
  kind: 'task' | 'routine' | 'weekly';
  targetId: string;
  at: Date;
  title: string;
  body: string;
};

type PlanInput = {
  today: ISODate;
  now: Date;
  tasks: ReminderTask[];
  routines: ReminderRoutine[];
  /** Hora de aviso por defecto de la persona; null = sin aviso salvo hora propia. */
  defaultMinutes: DayMinutes | null;
  /** Días que se programan por adelantado. */
  days?: number;
  /** Máximo de avisos programados (Android limita las alarmas por app). */
  max?: number;
  /** Persona a la que se avisa y sus ausencias: los días fuera no avisa nada. */
  memberId?: string;
  absences?: Absence[];
  /** Rutina diaria: la hora por defecto se aparta del sueño y de las horas fuera. */
  routine?: DailyRoutine | null;
};

function overdueText(due: ISODate, day: ISODate): string {
  const late = diffDays(due, day);
  if (late <= 0) return 'Toca hoy';
  if (late === 1) return 'Vencida ayer';
  return `Vencida hace ${late} días`;
}

/**
 * Avisos de los próximos días (espec. M9), suponiendo que nada se completa:
 * - una tarea pendiente avisa una vez al día a su hora, y repite mientras esté vencida;
 * - las tareas de una rutina activa ese día usan el aviso de la rutina, que es uno solo;
 * - una rutina sin tareas pendientes ese día no avisa;
 * - los días de vacaciones o de ausencia de la persona no avisa (espec. M10);
 * - la hora por defecto no cae mientras duerme ni cuando está fuera de casa.
 */
export function planReminders(input: PlanInput): PlannedReminder[] {
  const { today, now, tasks, routines, defaultMinutes, days = 7, max = 60 } = input;
  const { memberId, absences = [], routine = null } = input;
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const out: PlannedReminder[] = [];

  for (let d = 0; d < days; d++) {
    const day = addDays(today, d);
    const covered = new Set<string>();
    const away = memberId
      ? isAway(absences, memberId, day)
      : absences.some((a) => a.memberId === null && a.startDate <= day && day <= a.endDate);
    if (away) continue;

    for (const r of routines) {
      if (!r.enabled || r.timeMinutes === null || !maskIncludes(r.daysMask, day)) continue;
      r.taskIds.forEach((id) => covered.add(id));
      const pending = r.taskIds
        .map((id) => byId.get(id))
        .filter((t): t is ReminderTask => t !== undefined && t.due <= day);
      const at = atTime(day, r.timeMinutes);
      if (pending.length === 0 || at <= now) continue;
      const names = pending.map((t) => t.title);
      const list = names.length > 3 ? `${names.slice(0, 3).join(', ')}…` : names.join(', ');
      out.push({
        id: `r:${r.id}:${day}`,
        kind: 'routine',
        targetId: r.id,
        at,
        title: r.name,
        body: `${pending.length} ${pending.length === 1 ? 'tarea' : 'tareas'}: ${list}`,
      });
    }

    for (const t of tasks) {
      const pinnedToday = day === t.due && t.pinnedMinutes != null;
      if ((covered.has(t.id) && !pinnedToday) || t.due > day) continue;
      // Las horas elegidas a mano (fijada o propia) se respetan; la de por defecto se ajusta.
      const minutes = pinnedToday
        ? t.pinnedMinutes!
        : (t.timeMinutes ??
          (defaultMinutes === null ? null : quietAdjust(defaultMinutes, routine, day)));
      if (minutes === null) continue;
      const at = atTime(day, minutes);
      if (at <= now) continue;
      out.push({
        id: `t:${t.id}:${day}`,
        kind: 'task',
        targetId: t.id,
        at,
        title: t.title,
        body: `${overdueText(t.due, day)} · ${t.roomName}`,
      });
    }
  }

  return out.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, max);
}
