import type { members } from '@/db/schema';
import type { TaskView } from '@/db/views';
import type { ISODate } from '@/domain/dates';
import type { ForecastTask, Occurrence } from '@/domain/forecast';
import type { HistoryRecord } from '@/domain/stats';

import { colors } from '../theme';

export type Member = typeof members.$inferSelect;

/** Filtro del calendario: todo, una persona (lo que hizo sola) o «Ambos». */
export type Filter = { kind: 'all' } | { kind: 'member'; id: string } | { kind: 'joint' };

export const BOTH_COLOR = colors.both;

export function filterHistory(records: HistoryRecord[], f: Filter): HistoryRecord[] {
  if (f.kind === 'all') return records;
  if (f.kind === 'joint') return records.filter((r) => r.isJoint);
  return records.filter((r) => !r.isJoint && r.memberIds.includes(f.id));
}

export function filterForecast(occ: Occurrence[], f: Filter): Occurrence[] {
  if (f.kind === 'all') return occ;
  if (f.kind === 'joint') return occ.filter((o) => o.who.kind === 'joint');
  return occ.filter((o) => o.who.kind === 'member' && o.who.memberId === f.id);
}

export function toForecastTask(v: TaskView): ForecastTask {
  return {
    id: v.id,
    due: v.due,
    frequencyDays: v.frequencyDays,
    estMinutes: v.estMinutes,
    mode: v.mode,
    fixedMemberId: v.fixedMemberId,
    assignedMemberId: v.assignedMemberId,
    pinnedDate: v.pinnedDate,
    pinnedMinutes: v.pinnedMinutes,
    oneOff: v.oneOff,
    recurrence: v.recurrence,
    season: v.season ?? null,
    paused: v.paused === true,
    dayPart: v.dayPart,
  };
}

/** Agrupa por día. */
export function byDay<T extends { date?: ISODate; doneOn?: ISODate }>(items: T[]) {
  const map = new Map<ISODate, T[]>();
  for (const it of items) {
    const day = (it.doneOn ?? it.date)!;
    const list = map.get(day) ?? [];
    list.push(it);
    map.set(day, list);
  }
  return map;
}

/** Colores de los puntos de un día: una por persona que hizo algo sola, y ámbar si hubo conjuntas. */
export function dayDots(records: HistoryRecord[], people: Member[]): string[] {
  const out: string[] = [];
  for (const p of people) {
    if (records.some((r) => !r.isJoint && r.memberIds.includes(p.id))) out.push(p.color);
  }
  if (records.some((r) => r.isJoint)) out.push(BOTH_COLOR);
  return out;
}

export function sumMinutes(items: { minutes?: number; estMinutes?: number }[]): number {
  return items.reduce((s, i) => s + (i.minutes ?? i.estMinutes ?? 0), 0);
}
