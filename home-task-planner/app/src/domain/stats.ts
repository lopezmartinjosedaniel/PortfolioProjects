import { addDays, type ISODate } from './dates';
import { startOfWeek } from './calendar';
import { LOAD_TIE_MARGIN } from './rotation';

/** Un registro completado, con lo necesario para las estadísticas. */
export type HistoryRecord = {
  id: string;
  taskId: string;
  title: string;
  roomName: string;
  doneOn: ISODate;
  completedAt: string;
  minutes: number;
  timed: boolean;
  isJoint: boolean;
  memberIds: string[];
  /** Intensidad de la tarea (1 ligera, 2 normal, 3 pesada), para el reparto por esfuerzo. */
  intensity?: number;
};

export function inRange(records: HistoryRecord[], from: ISODate, to: ISODate) {
  return records.filter((r) => r.doneOn >= from && r.doneOn <= to);
}

export type Split = {
  /** Minutos de cada persona, contando las conjuntas enteras (espec. M11). */
  perMember: Map<string, number>;
  /** Solo lo que hizo cada persona por su cuenta. */
  individual: Map<string, number>;
  /** Minutos de las conjuntas («Ambos»), una vez. */
  joint: number;
  /** Parte de cada persona sobre la suma de todas (0–1). */
  share: Map<string, number>;
};

export function splitMinutes(records: HistoryRecord[], memberIds: string[]): Split {
  const perMember = new Map(memberIds.map((id) => [id, 0]));
  const individual = new Map(memberIds.map((id) => [id, 0]));
  let joint = 0;
  for (const r of records) {
    if (r.isJoint) joint += r.minutes;
    for (const id of r.memberIds) {
      if (!perMember.has(id)) continue;
      perMember.set(id, perMember.get(id)! + r.minutes);
      if (!r.isJoint) individual.set(id, individual.get(id)! + r.minutes);
    }
  }
  const sum = [...perMember.values()].reduce((a, b) => a + b, 0);
  const share = new Map(memberIds.map((id) => [id, sum > 0 ? perMember.get(id)! / sum : 0]));
  return { perMember, individual, joint, share };
}

export type JointSummary = {
  minutes: number;
  count: number;
  avgMinutes: number;
  top: { title: string; count: number }[];
};

/** El apartado «Ambos»: minutos juntos, conjuntas más frecuentes y tiempo medio. */
export function jointSummary(records: HistoryRecord[], topN = 3): JointSummary {
  const joint = records.filter((r) => r.isJoint);
  const minutes = joint.reduce((s, r) => s + r.minutes, 0);
  const counts = new Map<string, number>();
  for (const r of joint) counts.set(r.title, (counts.get(r.title) ?? 0) + 1);
  const top = [...counts.entries()]
    .map(([title, count]) => ({ title, count }))
    .sort((a, b) => b.count - a.count || a.title.localeCompare(b.title))
    .slice(0, topN);
  return {
    minutes,
    count: joint.length,
    avgMinutes: joint.length ? Math.round(minutes / joint.length) : 0,
    top,
  };
}

export type AverageRow = {
  key: string;
  /** Media por vez hecha por una persona sola (null si nunca). */
  individualAvg: number | null;
  /** Media por vez hecha juntos (null si nunca). */
  jointAvg: number | null;
  count: number;
  totalMinutes: number;
};

/** Tiempo medio por tarea o por habitación, separando individual y «Ambos». */
export function averagesBy(
  records: HistoryRecord[],
  key: (r: HistoryRecord) => string,
): AverageRow[] {
  const groups = new Map<string, { ind: number[]; joint: number[] }>();
  for (const r of records) {
    const g = groups.get(key(r)) ?? { ind: [], joint: [] };
    (r.isJoint ? g.joint : g.ind).push(r.minutes);
    groups.set(key(r), g);
  }
  const avg = (xs: number[]) =>
    xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null;
  return [...groups.entries()]
    .map(([k, g]) => ({
      key: k,
      individualAvg: avg(g.ind),
      jointAvg: avg(g.joint),
      count: g.ind.length + g.joint.length,
      totalMinutes: [...g.ind, ...g.joint].reduce((a, b) => a + b, 0),
    }))
    .sort((a, b) => b.totalMinutes - a.totalMinutes || a.key.localeCompare(b.key));
}

/**
 * Racha del hogar: días seguidos con al menos una tarea hecha, hasta hoy.
 * Si hoy aún no se ha hecho nada, la racha cuenta hasta ayer.
 */
export function streak(doneDays: Set<ISODate>, today: ISODate): number {
  let day = doneDays.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (doneDays.has(day)) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

export type TaskTimeline = {
  taskId: string;
  startDate: ISODate;
  frequencyDays: number;
};

/**
 * Parte de las veces hechas a tiempo en [from, to]: una vez está a tiempo si se hizo
 * antes o el día que tocaba (la anterior + frecuencia; la primera, el día de alta).
 * Devuelve null si no hay nada que medir.
 */
export function onTimeRate(
  tasks: TaskTimeline[],
  records: Pick<HistoryRecord, 'taskId' | 'doneOn'>[],
  from: ISODate,
  to: ISODate,
): number | null {
  const byTask = new Map<string, ISODate[]>();
  for (const r of records) {
    const list = byTask.get(r.taskId) ?? [];
    list.push(r.doneOn);
    byTask.set(r.taskId, list);
  }
  let total = 0;
  let onTime = 0;
  for (const t of tasks) {
    const days = [...new Set(byTask.get(t.taskId) ?? [])].sort();
    let expected = t.startDate;
    for (const d of days) {
      if (d >= from && d <= to) {
        total++;
        if (d <= expected) onTime++;
      }
      expected = addDays(d, t.frequencyDays);
    }
  }
  return total > 0 ? onTime / total : null;
}

export type WeekBucket = {
  weekStart: ISODate;
  /** Minutos de cada persona por su cuenta. */
  individual: Map<string, number>;
  /** Minutos hechos juntos (una vez). */
  joint: number;
};

/** Minutos de las últimas `weeks` semanas (de lunes a domingo), de la más antigua a la actual. */
export function weeklyEvolution(
  records: HistoryRecord[],
  memberIds: string[],
  today: ISODate,
  weeks = 8,
): WeekBucket[] {
  const current = startOfWeek(today);
  const buckets: WeekBucket[] = Array.from({ length: weeks }, (_, i) => ({
    weekStart: addDays(current, -7 * (weeks - 1 - i)),
    individual: new Map(memberIds.map((id) => [id, 0])),
    joint: 0,
  }));
  const index = new Map(buckets.map((b, i) => [b.weekStart, i]));
  for (const r of records) {
    const i = index.get(startOfWeek(r.doneOn));
    if (i === undefined) continue;
    const b = buckets[i];
    if (r.isJoint) b.joint += r.minutes;
    else
      for (const id of r.memberIds) {
        if (b.individual.has(id)) b.individual.set(id, b.individual.get(id)! + r.minutes);
      }
  }
  return buckets;
}

/**
 * Reparto desequilibrado (espec. M11): la diferencia de carga de 14 días entre quien
 * más y quien menos lleva supera el 15 %. Devuelve la diferencia (0–1) o null si no lo está.
 */
export function imbalance(loads: Map<string, number>): number | null {
  const values = [...loads.values()];
  if (values.length < 2) return null;
  const max = Math.max(...values);
  const min = Math.min(...values);
  if (max <= 0) return null;
  const diff = (max - min) / max;
  return diff > LOAD_TIE_MARGIN ? diff : null;
}
