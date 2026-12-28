import { addDays, diffDays, type ISODate } from './dates';

/**
 * Vacaciones del hogar (memberId null) o ausencia de una persona; días incluidos.
 * Por horas (0.96, AH): `startTime` es el minuto en que se va el primer día y `endTime` el
 * minuto en que vuelve el último (null = el día entero). Un día suelto con las dos es un tramo.
 */
export type Absence = {
  memberId: string | null;
  startDate: ISODate;
  endDate: ISODate;
  startTime?: number | null;
  endTime?: number | null;
};

const DAY_MINUTES = 24 * 60;

/** Tramo [desde, hasta) en minutos en que la ausencia ocupa ese día, o null si no lo toca. */
export function awaySpan(a: Absence, day: ISODate): [number, number] | null {
  if (day < a.startDate || day > a.endDate) return null;
  const from = day === a.startDate ? Math.max(0, a.startTime ?? 0) : 0;
  const to = day === a.endDate ? Math.min(DAY_MINUTES, a.endTime ?? DAY_MINUTES) : DAY_MINUTES;
  return to > from ? [from, to] : null;
}

/** La ausencia toca ese día, aunque sea unas horas (para listarla o quitarla). */
export function touches(a: Absence, day: ISODate): boolean {
  return a.startDate <= day && day <= a.endDate;
}

/** La ausencia ocupa el día entero (las de unas horas no sacan a nadie del día). */
export function covers(a: Absence, day: ISODate): boolean {
  const span = awaySpan(a, day);
  return span !== null && span[0] === 0 && span[1] === DAY_MINUTES;
}

/** Tiene horas: no es de días completos. */
export function isPartial(a: Absence): boolean {
  return a.startTime != null || a.endTime != null;
}

/** Tramos en que la persona (o, con null, todo el hogar) no está ese día. */
export function awaySpans(
  absences: Absence[],
  memberId: string | null,
  day: ISODate,
): [number, number][] {
  return absences
    .filter((a) => a.memberId === null || (memberId !== null && a.memberId === memberId))
    .map((a) => awaySpan(a, day))
    .filter((s): s is [number, number] => s !== null);
}

/** Momento en que se hace una tarea ese día, en minutos [desde, hasta); null = cuando sea. */
export type TimeWindow = [number, number];

const PART_WINDOW: Record<string, TimeWindow> = {
  morning: [8 * 60, 14 * 60],
  afternoon: [14 * 60, 20 * 60],
  night: [20 * 60, 23 * 60],
};

/**
 * Cuándo se hace la tarea ese día (0.96): a la hora fijada (con su duración) o en su momento
 * del día (mañana, tarde, noche). Sin hora ni momento, null.
 */
export function taskWindow(t: {
  pinnedMinutes?: number | null;
  dayPart?: string | null;
  estMinutes?: number;
}): TimeWindow | null {
  if (t.pinnedMinutes != null) {
    return [
      t.pinnedMinutes,
      Math.min(DAY_MINUTES, t.pinnedMinutes + Math.max(1, t.estMinutes ?? 1)),
    ];
  }
  return (t.dayPart && PART_WINDOW[t.dayPart]) || null;
}

/**
 * La persona no está para hacerla (0.96): fuera el día entero o, si la tarea tiene hora o
 * momento, fuera al menos la mitad de ese rato. Sin hora, solo cuenta el día entero: el resto
 * del día sigue en casa.
 */
export function isAwayFor(
  absences: Absence[],
  memberId: string,
  day: ISODate,
  window: TimeWindow | null,
): boolean {
  if (isAway(absences, memberId, day)) return true;
  if (!window) return false;
  const [from, to] = window;
  const length = to - from;
  if (length <= 0) return false;
  return awayMinutesOn(absences, memberId, day, from, to) * 2 >= length;
}

/** Minutos fuera ese día dentro de [from, to) (por defecto, de 8:00 a 22:00), sin solapes. */
export function awayMinutesOn(
  absences: Absence[],
  memberId: string,
  day: ISODate,
  from = 8 * 60,
  to = 22 * 60,
): number {
  const spans = awaySpans(absences, memberId, day)
    .map(([a, b]) => [Math.max(a, from), Math.min(b, to)] as const)
    .filter(([a, b]) => b > a)
    .sort((x, y) => x[0] - y[0]);
  let total = 0;
  let end = from;
  for (const [a, b] of spans) {
    if (b <= end) continue;
    total += b - Math.max(a, end);
    end = b;
  }
  return total;
}

/**
 * Si `minutes` cae en un tramo fuera, el minuto en que vuelve ese día (null si no vuelve hasta
 * otro día). Sin tramo, el mismo minuto. Para que los avisos esperen a que vuelva.
 */
export function afterAway(
  absences: Absence[],
  memberId: string | null,
  day: ISODate,
  minutes: number,
): number | null {
  let m = minutes;
  const spans = awaySpans(absences, memberId, day).sort((x, y) => x[0] - y[0]);
  for (const [from, to] of spans) if (from <= m && m < to) m = to;
  return m >= DAY_MINUTES ? null : m;
}

/** El hogar está de vacaciones ese día. */
export function onVacation(absences: Absence[], day: ISODate): Absence | null {
  return absences.find((a) => a.memberId === null && covers(a, day)) ?? null;
}

/** La persona no está ese día (por su ausencia o por vacaciones del hogar). */
export function isAway(absences: Absence[], memberId: string, day: ISODate): boolean {
  return absences.some((a) => (a.memberId === null || a.memberId === memberId) && covers(a, day));
}

/** Días de vacaciones del hogar en el tramo (from, to]: no cuentan para la urgencia. */
export function vacationDaysBetween(absences: Absence[], from: ISODate, to: ISODate): number {
  if (to <= from) return 0;
  const days = new Set<ISODate>();
  for (const a of absences) {
    if (a.memberId !== null) continue;
    const start = a.startDate > addDays(from, 1) ? a.startDate : addDays(from, 1);
    const end = a.endDate < to ? a.endDate : to;
    // Solo los días enteros (0.96): el de salida a media tarde aún cuenta.
    for (let d = start; d <= end; d = addDays(d, 1)) if (covers(a, d)) days.add(d);
  }
  return days.size;
}

/**
 * Próxima fecha con la urgencia congelada en vacaciones (espec. M10): cuentan solo
 * los días fuera de vacaciones desde `base`. Si cae dentro de unas vacaciones, pasa
 * al día siguiente a que terminen.
 */
export function frozenDue(absences: Absence[], base: ISODate, frequencyDays: number): ISODate {
  let due = addDays(base, frequencyDays);
  for (let i = 0; i < 50; i++) {
    const target = addDays(base, frequencyDays + vacationDaysBetween(absences, base, due));
    if (target === due) break;
    due = target;
  }
  return afterVacation(absences, due);
}

/** Si `day` cae en vacaciones del hogar, el día siguiente a que terminen. */
export function afterVacation(absences: Absence[], day: ISODate): ISODate {
  let d = day;
  // Seguridad 0.90.3: con un fin mal formado no se avanzaba nunca (bucle sin fin). Cada salto
  // pasa unas vacaciones; si no avanza o son demasiadas, se deja en el día dado.
  for (let i = 0, v = onVacation(absences, d); v; i++, v = onVacation(absences, d)) {
    // Si el último día vuelve a una hora (0.96), ese día ya cuenta.
    const next = covers(v, v.endDate) ? addDays(v.endDate, 1) : v.endDate;
    if (!(next > d) || i >= 1000) return day;
    d = next;
  }
  return d;
}

/** Días transcurridos desde `from` hasta `to` sin contar vacaciones. */
export function activeDaysBetween(absences: Absence[], from: ISODate, to: ISODate): number {
  return Math.max(0, diffDays(from, to) - vacationDaysBetween(absences, from, to));
}

/** Días de la persona fuera (ausencia o vacaciones) en [from, to]. */
export function awayDays(absences: Absence[], memberId: string, from: ISODate, to: ISODate) {
  let n = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) if (isAway(absences, memberId, d)) n++;
  return n;
}
