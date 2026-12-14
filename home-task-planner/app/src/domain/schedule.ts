import { activeDaysBetween, afterVacation, frozenDue, type Absence } from './absences';
import { addDays, diffDays, type ISODate } from './dates';

export type TaskSchedule = {
  frequencyDays: number;
  /** Último día en que se completó (null si nunca). */
  lastDone: ISODate | null;
  /** Fecha fijada a mano en el calendario (fase 4). */
  pinnedDate: ISODate | null;
  /** Aplazada hasta esta fecha. */
  postponedUntil: ISODate | null;
};

/**
 * Fecha en la que toca la tarea.
 * Prioridad: fecha fijada → aplazamiento → última vez + frecuencia.
 * Una tarea que nunca se ha hecho toca el día en que se creó (`createdOn`).
 * Las vacaciones del hogar congelan la cuenta (fase 5).
 */
export function dueDate(task: TaskSchedule, createdOn: ISODate, absences: Absence[] = []): ISODate {
  if (task.pinnedDate) return task.pinnedDate;
  const natural = task.lastDone
    ? absences.length
      ? frozenDue(absences, task.lastDone, task.frequencyDays)
      : addDays(task.lastDone, task.frequencyDays)
    : afterVacation(absences, createdOn);
  if (task.postponedUntil && task.postponedUntil > natural) return task.postponedUntil;
  return natural;
}

export type DueStatus = 'overdue' | 'today' | 'upcoming';

export function dueStatus(due: ISODate, today: ISODate): DueStatus {
  if (due < today) return 'overdue';
  if (due === today) return 'today';
  return 'upcoming';
}

/** Días de retraso respecto a la fecha en que tocaba (0 si no está vencida). */
export function overdueDays(due: ISODate, today: ISODate): number {
  return Math.max(0, diffDays(due, today));
}

/** Nueva fecha de aplazamiento: +N días desde hoy. */
export function postponeBy(days: number, today: ISODate): ISODate {
  if (days < 1) throw new RangeError('Se aplaza al menos un día');
  return addDays(today, days);
}

/** Texto de frecuencia: «Diaria», «Cada 3 días», «Semanal», «Cada 2 semanas», «Mensual». */
export function frequencyLabel(days: number): string {
  if (days === 1) return 'Diaria';
  if (days === 7) return 'Semanal';
  if (days === 30) return 'Mensual';
  if (days % 7 === 0) return `Cada ${days / 7} semanas`;
  return `Cada ${days} días`;
}

/** Minutos estimados según intensidad, mientras no haya mediciones (espec. §4). */
export function defaultMinutes(intensity: 1 | 2 | 3): number {
  return { 1: 10, 2: 25, 3: 45 }[intensity];
}

/**
 * Urgencia con fechas ISO: días desde la última vez / frecuencia (sin historial = 1).
 * Los días de vacaciones del hogar no cuentan.
 */
export function urgencyOn(
  lastDone: ISODate | null,
  frequencyDays: number,
  today: ISODate,
  absences: Absence[] = [],
): number {
  if (lastDone === null) return 1;
  const days = absences.length
    ? activeDaysBetween(absences, lastDone, today)
    : diffDays(lastDone, today);
  return Math.max(0, days / frequencyDays);
}

/**
 * Tarea encadenada (espec. HU4.3): toca `afterDays` días después de hacer otra (la «previa»),
 * una vez por cada vez que se hace la previa. Por ejemplo, «Recoger el tendedero» 2 días
 * después de «Poner lavadora de color».
 * - Activa: la previa se hizo después de la última vez de esta → toca previa + afterDays.
 * - En espera: si no, se prevé para cuando toque la previa (o desde hoy) + afterDays, pero no
 *   aparece en Hoy ni avisa hasta que se haga la previa.
 */
export function chainedDue(input: {
  afterDays: number;
  previousLastDone: ISODate | null;
  previousDue: ISODate | null;
  lastDone: ISODate | null;
  today: ISODate;
}): { due: ISODate; waiting: boolean } {
  const { afterDays, previousLastDone, previousDue, lastDone, today } = input;
  const delay = Math.max(0, afterDays);
  if (previousLastDone && (!lastDone || lastDone < previousLastDone)) {
    return { due: addDays(previousLastDone, delay), waiting: false };
  }
  const from = previousDue && previousDue > today ? previousDue : today;
  // En espera no toca hoy: como pronto, mañana (si la anterior se hace hoy, ya se recalcula).
  const due = addDays(from, delay);
  const tomorrow = addDays(today, 1);
  return { due: due < tomorrow ? tomorrow : due, waiting: true };
}
