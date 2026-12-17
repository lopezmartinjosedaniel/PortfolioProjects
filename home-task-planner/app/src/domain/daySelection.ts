/**
 * Selección de días en un calendario (ausencias y vacaciones, 0.36.0).
 * - «Días sueltos»: cada toque marca o desmarca un día.
 * - «Del… al…»: el primer toque fija el inicio y el segundo marca todo el tramo;
 *   un tercer toque empieza otro tramo.
 * Al guardar, los días se juntan en tramos seguidos: cada tramo es una ausencia.
 */
import { addDays, diffDays, type ISODate } from './dates';

export type SelectMode = 'days' | 'range';

export type DaySelection = {
  days: ISODate[];
  /** Inicio de un tramo a medio elegir (modo «Del… al…»). */
  anchor: ISODate | null;
};

export const EMPTY_SELECTION: DaySelection = { days: [], anchor: null };

export function tapDay(sel: DaySelection, day: ISODate, mode: SelectMode): DaySelection {
  if (mode === 'days') {
    const days = sel.days.includes(day)
      ? sel.days.filter((d) => d !== day)
      : [...sel.days, day].sort();
    return { days, anchor: null };
  }
  if (sel.anchor === null) return { days: [day], anchor: day };
  const [from, to] = sel.anchor <= day ? [sel.anchor, day] : [day, sel.anchor];
  return { days: daysBetween(from, to), anchor: null };
}

export function daysBetween(from: ISODate, to: ISODate): ISODate[] {
  return Array.from({ length: diffDays(from, to) + 1 }, (_, i) => addDays(from, i));
}

export type Run = { startDate: ISODate; endDate: ISODate };

/** Junta los días en tramos seguidos, ordenados. */
export function toRuns(days: ISODate[]): Run[] {
  const sorted = [...new Set(days)].sort();
  const runs: Run[] = [];
  for (const d of sorted) {
    const last = runs[runs.length - 1];
    if (last && addDays(last.endDate, 1) === d) last.endDate = d;
    else runs.push({ startDate: d, endDate: d });
  }
  return runs;
}

const MONTHS = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sept',
  'oct',
  'nov',
  'dic',
];

function short(day: ISODate): string {
  return `${Number(day.slice(8, 10))} ${MONTHS[Number(day.slice(5, 7)) - 1]}`;
}

/** «2 ene, 5 ene y 9–12 ene»: cada tramo con su mes. */
export function formatRuns(runs: Run[]): string {
  const parts = runs.map((r) => {
    if (r.startDate === r.endDate) return short(r.startDate);
    const sameMonth = r.startDate.slice(0, 7) === r.endDate.slice(0, 7);
    return sameMonth
      ? `${Number(r.startDate.slice(8, 10))}–${short(r.endDate)}`
      : `${short(r.startDate)} – ${short(r.endDate)}`;
  });
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} y ${parts[parts.length - 1]}`;
}
