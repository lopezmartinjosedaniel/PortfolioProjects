import { afterAway, isAway, onVacation, type Absence } from './absences';
import { addDays, diffDays, toISODate, type ISODate } from './dates';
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
  /** Minutos que lleva (para el resumen del día). */
  minutes?: number;
};

/**
 * Cómo avisa este móvil (0.73, lienzo 11.2): cada tarea a su hora (las que coinciden, en un
 * solo aviso), un resumen por la mañana con lo de hoy, o las dos cosas. Las tareas con hora
 * elegida a mano y las rutinas avisan siempre a su hora.
 */
export type ReminderMode = 'each' | 'digest' | 'both';
export const REMINDER_MODES: ReminderMode[] = ['each', 'digest', 'both'];
export function parseReminderMode(value: string | null | undefined): ReminderMode {
  return value === 'digest' || value === 'both' ? value : 'each';
}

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
  /** Identificador estable: «t:<tarea>:<día>», «r:<rutina>:<día>», «g:<día>:<hora>» (varias
   * tareas a la vez), «d:<día>» (resumen del día) o «w:<lunes>» (resumen semanal). */
  id: string;
  kind: 'task' | 'routine' | 'weekly' | 'group' | 'digest';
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
  /** Cómo avisar (por defecto, cada una a su hora). */
  mode?: ReminderMode;
  /** Hora del resumen del día; si falta, la hora por defecto o las 9:00. */
  digestMinutes?: DayMinutes | null;
};

function clock(at: Date): string {
  return `${at.getHours()}:${String(at.getMinutes()).padStart(2, '0')}`;
}

/** Las tareas que avisan a la misma hora van en un solo aviso que abre Hoy. */
function groupSameTime(list: PlannedReminder[], day: ISODate): PlannedReminder[] {
  const byTime = new Map<number, PlannedReminder[]>();
  for (const r of list) {
    const key = r.at.getTime();
    byTime.set(key, [...(byTime.get(key) ?? []), r]);
  }
  const out: PlannedReminder[] = [];
  for (const same of byTime.values()) {
    if (same.length === 1) {
      out.push(same[0]);
      continue;
    }
    const at = same[0].at;
    const names = same.map((r) => r.title);
    const shown = names.length > 6 ? [...names.slice(0, 5), `y ${names.length - 5} más`] : names;
    out.push({
      id: `g:${day}:${at.getHours() * 60 + at.getMinutes()}`,
      kind: 'group',
      targetId: day,
      at,
      title: `${same.length} tareas para las ${clock(at)}`,
      body: shown.join(' · '),
    });
  }
  return out;
}

/** Resumen del día: cuántas, cuánto tiempo y por cuál empezar. Sin tareas, no avisa. */
export function dayDigest(pending: ReminderTask[], day: ISODate, at: Date): PlannedReminder | null {
  if (pending.length === 0) return null;
  const minutes = pending.reduce((sum, t) => sum + (t.minutes ?? 0), 0);
  const first = [...pending].sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0))[0];
  const late = diffDays(first.due, day);
  const start =
    late > 0
      ? `Empieza por «${first.title}» (${overdueText(first.due, day).toLowerCase()}).`
      : `Empieza por «${first.title}».`;
  const count = pending.length === 1 ? '1 tarea' : `${pending.length} tareas`;
  return {
    id: `d:${day}`,
    kind: 'digest',
    targetId: day,
    at,
    title: `Hoy tienes ${count}${minutes > 0 ? ` · unos ${minutes} min` : ''}`,
    body: start,
  };
}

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
  const { memberId, absences = [], routine = null, mode = 'each' } = input;
  const digestBase = input.digestMinutes ?? defaultMinutes ?? 9 * 60;
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const out: PlannedReminder[] = [];

  for (let d = 0; d < days; d++) {
    const day = addDays(today, d);
    const covered = new Set<string>();
    const away = memberId ? isAway(absences, memberId, day) : onVacation(absences, day) !== null;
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

    const dayTasks: PlannedReminder[] = [];
    for (const t of tasks) {
      const pinnedToday = day === t.due && t.pinnedMinutes != null;
      if ((covered.has(t.id) && !pinnedToday) || t.due > day) continue;
      // Con el resumen del día, solo avisan sueltas las que tienen hora elegida a mano.
      const chosen = pinnedToday || t.timeMinutes !== null;
      if (mode === 'digest' && !chosen) continue;
      // Las horas elegidas a mano (fijada o propia) se respetan; la de por defecto se ajusta.
      const minutes = pinnedToday
        ? t.pinnedMinutes!
        : (t.timeMinutes ??
          (defaultMinutes === null ? null : quietAdjust(defaultMinutes, routine, day)));
      if (minutes === null) continue;
      const at = atTime(day, minutes);
      if (at <= now) continue;
      dayTasks.push({
        id: `t:${t.id}:${day}`,
        kind: 'task',
        targetId: t.id,
        at,
        title: t.title,
        body: `${overdueText(t.due, day)} · ${t.roomName}`,
      });
    }
    out.push(...groupSameTime(dayTasks, day));

    // Si la hora cae en un hueco de la rutina sin alternativa ese día, no hay resumen.
    const digestAt = mode === 'each' ? null : quietAdjust(digestBase, routine, day);
    if (digestAt !== null) {
      const digest = dayDigest(
        tasks.filter((t) => t.due <= day),
        day,
        atTime(day, digestAt),
      );
      if (digest && digest.at > now) out.push(digest);
    }
  }

  // Ausencias por horas (0.96): lo que cae mientras no está espera a que vuelva ese día.
  const waited = out.flatMap((r) => {
    const day = toISODate(r.at);
    const minutes = r.at.getHours() * 60 + r.at.getMinutes();
    const back = afterAway(absences, memberId ?? null, day, minutes);
    if (back === null) return [];
    if (back === minutes) return [r];
    const at = atTime(day, back);
    return at <= now ? [] : [{ ...r, at }];
  });
  return waited.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, max);
}
