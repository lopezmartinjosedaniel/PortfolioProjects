import { addMonths, daysInMonth, MONTH_NAMES, monthOf } from './calendar';
import { addDays, diffDays, type ISODate } from './dates';
import { inRange, type HistoryRecord } from './stats';
import { weekdayIndex } from './time';
import { dateNames } from './dateNames';

/**
 * Estadísticas en una pantalla (0.68, aprobado en el lienzo, tablero 18): periodo Semana, Mes o
 * Año comparado con el anterior, frases de Hogarín, calendario de calor y reparto por minutos,
 * esfuerzo u organización.
 */
export type StatsPeriod = 'week' | 'month' | 'year';

export type PeriodRange = {
  from: ISODate;
  to: ISODate;
  /** Mismo tramo del periodo anterior (para comparar justo: mismos días transcurridos). */
  prevFrom: ISODate;
  prevTo: ISODate;
  /** «Esta semana», «Diciembre», «2026». */
  label: string;
};

/**
 * Primer día del historial que necesita Estadísticas (D8): el periodo anterior, las 8 semanas de
 * la evolución y, antes, la frecuencia más larga. Con eso la puntualidad da lo mismo que con
 * todo el historial: si la vez anterior de una tarea queda fuera, ya iba tarde de todas formas.
 */
export function statsHistoryFrom(range: PeriodRange, today: ISODate, maxFrequency: number) {
  const weeks = addDays(today, -7 * 8 - 6);
  const first = range.prevFrom < weeks ? range.prevFrom : weeks;
  return addDays(first, -Math.min(Math.max(maxFrequency, 1), 400));
}

export function periodRange(period: StatsPeriod, today: ISODate): PeriodRange {
  if (period === 'week') {
    const from = addDays(today, -6);
    return {
      from,
      to: today,
      prevFrom: addDays(from, -7),
      prevTo: addDays(from, -1),
      label: 'Últimos 7 días',
    };
  }
  if (period === 'month') {
    const month = monthOf(today);
    const from = `${month}-01`;
    const prevDays = daysInMonth(addMonths(month, -1));
    const day = Number(today.slice(8, 10));
    const name = MONTH_NAMES[Number(month.slice(5, 7)) - 1];
    return {
      from,
      to: today,
      prevFrom: prevDays[0],
      prevTo: prevDays[Math.min(day, prevDays.length) - 1],
      label: name.charAt(0).toUpperCase() + name.slice(1),
    };
  }
  const year = Number(today.slice(0, 4));
  const md = today.slice(5);
  const prevTo = md === '02-29' ? `${year - 1}-02-28` : `${year - 1}-${md}`;
  return {
    from: `${year}-01-01`,
    to: today,
    prevFrom: `${year - 1}-01-01`,
    prevTo,
    label: String(year),
  };
}

/** Cambio en % frente al periodo anterior; null si antes no había nada con que comparar. */
export function percentChange(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

/** «▲ 12 % frente a antes» / «▼ 4 % …» / «= que antes»; null sin comparación. */
export function changeLabel(change: number | null): string | null {
  if (change === null) return null;
  if (change === 0) return '= que antes';
  return `${change > 0 ? '▲' : '▼'} ${Math.abs(change)} % frente a antes`;
}

export type HeatCell = { day: ISODate; minutes: number; level: number };

/** Calendario de calor: un cuadro por día, nivel 0 (nada) a 5 según el día con más minutos. */
export function heatCells(records: HistoryRecord[], from: ISODate, to: ISODate): HeatCell[] {
  const byDay = new Map<ISODate, number>();
  for (const r of inRange(records, from, to))
    byDay.set(r.doneOn, (byDay.get(r.doneOn) ?? 0) + r.minutes);
  const max = Math.max(0, ...byDay.values());
  const cells: HeatCell[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const minutes = byDay.get(d) ?? 0;
    cells.push({
      day: d,
      minutes,
      level: minutes === 0 || max === 0 ? 0 : Math.max(1, Math.ceil((minutes / max) * 5)),
    });
  }
  return cells;
}

// Lunes primero.
const WEEKDAY_NAMES = [...dateNames().weekdays.slice(1), dateNames().weekdays[0]];

/**
 * Hasta tres frases de Hogarín sobre el periodo: el día de la semana más fuerte, la habitación
 * que más tiempo se lleva y el cambio frente al periodo anterior (o la tarea estrella).
 */
export function insights(
  records: HistoryRecord[],
  previous: HistoryRecord[],
  shared: boolean,
): string[] {
  if (records.length === 0) return [];
  const out: string[] = [];
  const total = records.reduce((s, r) => s + r.minutes, 0);
  const byWeekday = Array(7).fill(0) as number[];
  for (const r of records) byWeekday[weekdayIndex(r.doneOn)] += r.minutes;
  const best = byWeekday.indexOf(Math.max(...byWeekday));
  const days = new Set(records.map((r) => r.doneOn)).size;
  if (days >= 3 && byWeekday[best] > 0) {
    out.push(
      `El ${WEEKDAY_NAMES[best]} es cuando más ${shared ? 'hacéis' : 'haces'}: ${byWeekday[best]} min.`,
    );
  }
  const byRoom = new Map<string, number>();
  for (const r of records) byRoom.set(r.roomName, (byRoom.get(r.roomName) ?? 0) + r.minutes);
  const [room, roomMinutes] = [...byRoom.entries()].sort((a, b) => b[1] - a[1])[0];
  if (total > 0 && byRoom.size > 1) {
    out.push(`${room} se lleva el ${Math.round((roomMinutes / total) * 100)} % del tiempo.`);
  }
  const prevTotal = previous.reduce((s, r) => s + r.minutes, 0);
  const change = percentChange(total, prevTotal);
  if (change !== null && Math.abs(change) >= 10) {
    out.push(
      change > 0
        ? `${change} % más tiempo que en el periodo anterior.`
        : `${-change} % menos tiempo que en el periodo anterior.`,
    );
  } else {
    const byTask = new Map<string, number>();
    for (const r of records) byTask.set(r.title, (byTask.get(r.title) ?? 0) + 1);
    const [title, count] = [...byTask.entries()].sort((a, b) => b[1] - a[1])[0];
    if (count > 1) out.push(`Tarea estrella: «${title}», ${count} veces.`);
  }
  return out.slice(0, 3);
}

export type ShareMeasure = 'minutes' | 'effort' | 'organize';

/** Esfuerzo de cada persona: minutos × intensidad (las conjuntas cuentan para todas). */
export function effortShares(records: HistoryRecord[], memberIds: string[]): Map<string, number> {
  const points = new Map(memberIds.map((id) => [id, 0]));
  for (const r of records) {
    for (const id of r.memberIds) {
      if (points.has(id)) points.set(id, points.get(id)! + r.minutes * (r.intensity ?? 2));
    }
  }
  return toShares(points);
}

/** Organización: tareas creadas y pedidas por cada persona en el periodo. */
export function organizeShares(
  created: { memberId: string | null; on: ISODate }[],
  from: ISODate,
  to: ISODate,
  memberIds: string[],
): { shares: Map<string, number>; counts: Map<string, number> } {
  const counts = new Map(memberIds.map((id) => [id, 0]));
  for (const c of created) {
    if (c.memberId && counts.has(c.memberId) && c.on >= from && c.on <= to) {
      counts.set(c.memberId, counts.get(c.memberId)! + 1);
    }
  }
  return { shares: toShares(counts), counts };
}

function toShares(values: Map<string, number>): Map<string, number> {
  const sum = [...values.values()].reduce((s, v) => s + v, 0);
  return new Map([...values].map(([id, v]) => [id, sum > 0 ? v / sum : 0]));
}

/** Días del periodo (para la media por día). */
export function periodDays(range: PeriodRange): number {
  return diffDays(range.from, range.to) + 1;
}
