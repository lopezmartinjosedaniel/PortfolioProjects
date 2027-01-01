/**
 * «Visitas en casa» (0.63): eliges el día de la visita y qué zonas; Hogarín toma lo que toca
 * antes de esa fecha (y lo que tocaría justo después, para que la casa esté recién hecha) y
 * lo reparte en los días anteriores. Lo largo o de poca frecuencia, antes; lo rápido y diario,
 * el mismo día. Sin base de datos: la pantalla fija el plan con `planTask`.
 */
import { addDays, diffDays, type ISODate } from './dates';

/** Habitaciones que ven las visitas cuando se preparan solo las zonas comunes. */
export const COMMON_ROOM_TYPES = ['cocina', 'bano', 'salon', 'entrada', 'terraza'] as const;
/** Lo que tocaría en estos días después de la visita también se adelanta. */
export const VISIT_AFTER_DAYS = 3;
/** Cuántos días antes se puede elegir la visita (hoy incluido). */
export const VISIT_MAX_DAYS = 7;

export type VisitScope = 'comunes' | 'toda';

export type VisitCandidate = {
  id: string;
  title: string;
  roomId: string;
  due: ISODate;
  estMinutes: number;
  frequencyDays: number;
  doneTodayId: string | null;
  waiting?: boolean;
};

export type VisitItem<T> = { task: T; date: ISODate };
export type VisitDay<T> = { date: ISODate; items: VisitItem<T>[]; minutes: number };

/** Rápida y frecuente: se deja para el mismo día de la visita. */
export function lastMinute(t: { estMinutes: number; frequencyDays: number }): boolean {
  return t.estMinutes <= 5 || t.frequencyDays <= 2;
}

/**
 * Plan día a día, de hoy al día de la visita. Cada tarea va al día con menos minutos de los
 * que le corresponden: las rápidas, el mismo día; el resto, los días anteriores (o hoy si la
 * visita es hoy o mañana y no hay más días).
 */
export function visitPlan<T extends VisitCandidate>(input: {
  views: T[];
  today: ISODate;
  visit: ISODate;
  scope: VisitScope;
  /** Tipo de cada habitación (para «zonas comunes»). */
  roomTypes: ReadonlyMap<string, string>;
}): VisitDay<T>[] {
  const { today, visit } = input;
  const span = Math.max(0, diffDays(today, visit));
  const days: VisitDay<T>[] = Array.from({ length: span + 1 }, (_, i) => ({
    date: addDays(today, i),
    items: [],
    minutes: 0,
  }));
  const limit = addDays(visit, VISIT_AFTER_DAYS);
  const common = new Set<string>(COMMON_ROOM_TYPES);
  const chosen = input.views
    .filter(
      (v) =>
        !v.waiting &&
        !v.doneTodayId &&
        v.due <= limit &&
        (input.scope === 'toda' || common.has(input.roomTypes.get(v.roomId) ?? 'otra')),
    )
    // Las largas primero, para que el reparto quede equilibrado.
    .sort((a, b) => b.estMinutes - a.estMinutes || a.title.localeCompare(b.title));
  for (const task of chosen) {
    const quick = lastMinute(task);
    const allowed = quick || span === 0 ? [days[span]] : days.slice(0, span);
    const target = allowed.reduce((best, d) => (d.minutes < best.minutes ? d : best));
    target.items.push({ task, date: target.date });
    target.minutes += task.estMinutes;
  }
  days.forEach((d) => d.items.sort((a, b) => a.task.title.localeCompare(b.task.title)));
  return days.filter((d) => d.items.length > 0);
}

/**
 * Día con el que se abre Visitas (0.106, MV1 A): el día elegido en el calendario si cae dentro
 * de los próximos `VISIT_MAX_DAYS`; si no (o sin día), pasado mañana, como siempre.
 */
export function initialVisitOffset(day: string | undefined, today: ISODate): number {
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return 2;
  const d = diffDays(today, day as ISODate);
  return d >= 0 && d < VISIT_MAX_DAYS ? d : 2;
}
