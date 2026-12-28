import { addDays, type ISODate } from './dates';

/**
 * Día ligero (0.94, QC2): un tope de minutos al día, de cada persona y guardado en su móvil.
 * Hoy avisa si se pasa y «Pasar lo que sobra» propone a qué día mover lo que menos urge;
 * nunca mueve nada sin confirmar.
 */
export const DAY_CAP_KEY = 'hoy.tope';
/** Día en que se pulsó «Así está bien»: ese día no vuelve a avisar. */
export const DAY_CAP_SEEN_KEY = 'hoy.tope.visto';
export const DAY_CAP_OPTIONS = [30, 45, 60, 90, 120, 180];

export function parseDayCap(value: string | null): number | null {
  const n = Number(value);
  return Number.isInteger(n) && n >= 15 && n <= 600 ? n : null;
}

export type CapTask = {
  id: string;
  title: string;
  estMinutes: number;
  urgency: number;
  status: 'overdue' | 'today' | 'upcoming';
  frequencyDays: number;
  oneOff: boolean;
  pinnedDate: ISODate | null;
  recurrence: string | null;
  afterTaskId: string | null;
};

export type CapMove = { id: string; title: string; to: ISODate; minutes: number };

export const minutesOf = (tasks: { estMinutes: number }[]) =>
  tasks.reduce((s, t) => s + t.estMinutes, 0);

/** Se puede mover sin que choque con su siguiente vez ni deje nada vencido. */
function maxShift(t: CapTask, today: ISODate): number {
  if (t.status !== 'today' || t.pinnedDate === today || t.recurrence || t.afterTaskId) return 0;
  if (t.oneOff) return 6;
  return Math.min(6, t.frequencyDays - 1);
}

/**
 * Qué mover y a qué día para quedar en el tope: primero lo que menos urge (a igual urgencia, lo
 * más largo), cada una al día con menos carga mía de los que admite (a igualdad, el más cercano).
 * `load` son mis minutos ya previstos por día.
 */
export function planOverflow(
  mine: CapTask[],
  cap: number,
  load: Map<ISODate, number>,
  today: ISODate,
  /** Días llenos en el calendario del móvil (0.97, DL1 A): no se mueve nada allí. */
  blocked: (day: ISODate) => boolean = () => false,
): CapMove[] {
  let total = minutesOf(mine);
  if (total <= cap) return [];
  const days = new Map(load);
  const moves: CapMove[] = [];
  const candidates = mine
    .filter((t) => maxShift(t, today) > 0)
    .sort((a, b) => a.urgency - b.urgency || b.estMinutes - a.estMinutes);
  for (const t of candidates) {
    if (total <= cap) break;
    let best: ISODate | null = null;
    for (let d = 1; d <= maxShift(t, today); d++) {
      const day = addDays(today, d);
      if (blocked(day)) continue;
      if (best === null || (days.get(day) ?? 0) < (days.get(best) ?? 0)) best = day;
    }
    if (!best) continue;
    days.set(best, (days.get(best) ?? 0) + t.estMinutes);
    moves.push({ id: t.id, title: t.title, to: best, minutes: t.estMinutes });
    total -= t.estMinutes;
  }
  return moves;
}

/**
 * Tope de un día con una ausencia de unas horas (0.96, AH2 A): baja en proporción a lo que
 * se está fuera entre las 8:00 y las 22:00 (14 h). Al menos 0.
 */
export function capForDay(cap: number, awayMinutes: number, span = 14 * 60): number {
  return Math.max(0, Math.round(cap * Math.max(0, 1 - awayMinutes / span)));
}
