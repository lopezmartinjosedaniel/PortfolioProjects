import {
  afterVacation,
  frozenDue,
  isAwayFor,
  onVacation,
  taskWindow,
  type Absence,
  type TimeWindow,
} from './absences';
import { nextSeasonStart } from './season';
import { addDays, type ISODate } from './dates';
import { nextOnOrAfter, parseRecurrence, type Recurrence } from './recurrence';
import { maskIncludes, type DayMinutes, type DaysMask } from './time';

export type ForecastTask = {
  id: string;
  /** Próxima fecha (ya tiene en cuenta aplazamientos y fecha fijada). */
  due: ISODate;
  frequencyDays: number;
  estMinutes: number;
  mode: 'rotating' | 'fixed' | 'joint';
  fixedMemberId: string | null;
  assignedMemberId: string | null;
  pinnedDate: ISODate | null;
  pinnedMinutes: DayMinutes | null;
  /** Puntual: solo aparece una vez. */
  oneOff?: boolean;
  /** Días concretos (HU4.5): las siguientes veces siguen el patrón, no la frecuencia. */
  recurrence?: string | null;
  /** Temporada (0.94): fuera de estos meses no toca. */
  season?: number[] | null;
  /** En pausa (0.94): no sale. */
  paused?: boolean;
  /** Momento del día (0.96): con ausencias por horas, quién está a ese rato. */
  dayPart?: string | null;
};

/** Quién la hará: una persona, las dos («Ambos») o aún no se sabe («Rotación»). */
export type ForecastWho =
  { kind: 'member'; memberId: string } | { kind: 'joint' } | { kind: 'rotation' };

export type Occurrence = {
  taskId: string;
  date: ISODate;
  /** La próxima vez (las siguientes son una previsión por frecuencia). */
  first: boolean;
  /** Ya debía estar hecha: se muestra en hoy. */
  overdue: boolean;
  /** Fijada a mano en el calendario. */
  pinned: boolean;
  timeMinutes: DayMinutes | null;
  estMinutes: number;
  who: ForecastWho;
};

function whoFor(t: ForecastTask, first: boolean): ForecastWho {
  if (t.mode === 'joint') return { kind: 'joint' };
  if (first && t.assignedMemberId) return { kind: 'member', memberId: t.assignedMemberId };
  if (t.mode === 'fixed' && t.fixedMemberId) return { kind: 'member', memberId: t.fixedMemberId };
  return { kind: 'rotation' };
}

export type ForecastOptions = {
  /** Vacaciones y ausencias (espec. M10). */
  absences?: Absence[];
  /** Personas del hogar, por orden: a quién pasa lo de quien no está. */
  memberIds?: string[];
};

/** Si la persona prevista no está ese día, pasa a la primera que sí está (o a rotación). */
function presentWho(
  who: ForecastWho,
  day: ISODate,
  opts: ForecastOptions,
  window: TimeWindow | null = null,
): ForecastWho {
  const { absences = [], memberIds = [] } = opts;
  if (who.kind !== 'member' || !isAwayFor(absences, who.memberId, day, window)) return who;
  const other = memberIds.find((id) => !isAwayFor(absences, id, day, window));
  return other ? { kind: 'member', memberId: other } : { kind: 'rotation' };
}

/**
 * Lo previsto entre `from` y `to` (desde hoy), suponiendo que cada tarea se hace el
 * día que toca: la siguiente vez es esa fecha + frecuencia (espec. §4, previsión diaria).
 * Lo vencido aparece hoy. En vacaciones del hogar no se prevé nada (la urgencia se
 * congela) y lo de una persona ausente lo hace quien está.
 */
export function forecastTasks(
  tasks: ForecastTask[],
  from: ISODate,
  to: ISODate,
  today: ISODate,
  opts: ForecastOptions = {},
): Occurrence[] {
  const absences = opts.absences ?? [];
  const start = from < today ? today : from;
  const out: Occurrence[] = [];
  for (const t of tasks) {
    if (t.paused) continue;
    const overdue = t.due < today;
    let day = afterVacation(absences, overdue ? today : t.due);
    let first = true;
    const pattern = t.oneOff ? null : parseRecurrence(t.recurrence);
    while (day <= to) {
      if (day >= start) {
        const pinned = first && t.pinnedDate === day;
        out.push({
          taskId: t.id,
          date: day,
          first,
          overdue: first && overdue,
          pinned,
          timeMinutes: pinned ? t.pinnedMinutes : null,
          estMinutes: t.estMinutes,
          who: presentWho(
            whoFor(t, first),
            day,
            opts,
            taskWindow({
              pinnedMinutes: pinned ? t.pinnedMinutes : null,
              dayPart: t.dayPart,
              estMinutes: t.estMinutes,
            }),
          ),
        });
      }
      if (t.oneOff) break;
      day = pattern
        ? nextPatternDay(pattern, day, absences)
        : frozenDue(absences, day, Math.max(1, t.frequencyDays));
      if (t.season) day = nextSeasonStart(day, t.season);
      first = false;
    }
  }
  return out.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      (a.timeMinutes ?? 24 * 60) - (b.timeMinutes ?? 24 * 60) ||
      Number(b.overdue) - Number(a.overdue),
  );
}

/** Siguiente día del patrón después de `day`, saltando las vacaciones del hogar. */
function nextPatternDay(pattern: Recurrence, day: ISODate, absences: Absence[]): ISODate {
  let next = nextOnOrAfter(pattern, addDays(day, 1));
  for (let i = 0; i < 20 && onVacation(absences, next); i++) {
    next = nextOnOrAfter(pattern, afterVacation(absences, next));
  }
  return next;
}

export type ForecastRoutine = {
  id: string;
  timeMinutes: DayMinutes | null;
  daysMask: DaysMask;
  enabled: boolean;
};

/** Rutinas activas que tocan `day`, por hora. */
export function routinesOn<T extends ForecastRoutine>(routines: T[], day: ISODate): T[] {
  return routines
    .filter((r) => r.enabled && maskIncludes(r.daysMask, day))
    .sort((a, b) => (a.timeMinutes ?? 24 * 60) - (b.timeMinutes ?? 24 * 60));
}

/**
 * Minutos previstos de un día por persona, más «Ambos» y lo que aún va por rotación.
 * Las conjuntas cuentan para cada participante (espec. §4).
 */
export function forecastMinutes(
  occurrences: Occurrence[],
  memberIds: string[],
): { perMember: Map<string, number>; joint: number; rotation: number; total: number } {
  const perMember = new Map(memberIds.map((id) => [id, 0]));
  let joint = 0;
  let rotation = 0;
  let total = 0;
  for (const o of occurrences) {
    total += o.estMinutes;
    if (o.who.kind === 'joint') {
      joint += o.estMinutes;
      for (const id of memberIds) perMember.set(id, (perMember.get(id) ?? 0) + o.estMinutes);
    } else if (o.who.kind === 'member') {
      perMember.set(o.who.memberId, (perMember.get(o.who.memberId) ?? 0) + o.estMinutes);
    } else {
      rotation += o.estMinutes;
    }
  }
  return { perMember, joint, rotation, total };
}
