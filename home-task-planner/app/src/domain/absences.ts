import { addDays, diffDays, type ISODate } from './dates';

/** Vacaciones del hogar (memberId null) o ausencia de una persona; días incluidos. */
export type Absence = { memberId: string | null; startDate: ISODate; endDate: ISODate };

export function covers(a: Absence, day: ISODate): boolean {
  return a.startDate <= day && day <= a.endDate;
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
    for (let d = start; d <= end; d = addDays(d, 1)) days.add(d);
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
    const next = addDays(v.endDate, 1);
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
