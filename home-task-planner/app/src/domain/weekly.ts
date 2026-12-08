import { startOfWeek } from './calendar';
import { addDays, parseISODate, toISODate, type ISODate } from './dates';
import type { Occurrence } from './forecast';
import { inRange, splitMinutes, type HistoryRecord } from './stats';

/** Resumen semanal (pendientes F2): lo hecho de lunes a domingo y lo previsto después. */
export type WeeklySummary = {
  weekStart: ISODate;
  weekEnd: ISODate;
  done: { count: number; minutes: number };
  /** Minutos de la semana anterior, para comparar. */
  previousMinutes: number;
  /** Por persona, en el orden dado; las conjuntas cuentan enteras para cada una. */
  people: { id: string; count: number; minutes: number; alone: number; share: number }[];

  joint: { count: number; minutes: number };
  /** Habitación con más minutos, si hubo algo. */
  topRoom: { name: string; minutes: number } | null;
  next: {
    count: number;
    minutes: number;
    perMember: Map<string, number>;
    joint: number;
    /** Lo que aún irá por turnos (se decide al llegar). */
    rotation: number;
  };
};

export const WEEKLY_NOTICE_MINUTES = 19 * 60;

export function weeklySummary(
  records: HistoryRecord[],
  memberIds: string[],
  weekStart: ISODate,
  nextWeek: Occurrence[],
): WeeklySummary {
  const weekEnd = addDays(weekStart, 6);
  const week = inRange(records, weekStart, weekEnd);
  const previous = inRange(records, addDays(weekStart, -7), addDays(weekStart, -1));
  const split = splitMinutes(week, memberIds);
  const sum = (rs: HistoryRecord[]) => rs.reduce((s, r) => s + r.minutes, 0);

  const rooms = new Map<string, number>();
  for (const r of week) rooms.set(r.roomName, (rooms.get(r.roomName) ?? 0) + r.minutes);
  const [topName, topMinutes] = [...rooms].sort((a, b) => b[1] - a[1])[0] ?? [];

  const perMember = new Map(memberIds.map((id) => [id, 0]));
  let joint = 0;
  let rotation = 0;
  for (const o of nextWeek) {
    if (o.who.kind === 'joint') joint += o.estMinutes;
    else if (o.who.kind === 'rotation') rotation += o.estMinutes;
    else if (perMember.has(o.who.memberId)) {
      perMember.set(o.who.memberId, perMember.get(o.who.memberId)! + o.estMinutes);
    } else rotation += o.estMinutes;
  }

  return {
    weekStart,
    weekEnd,
    done: { count: week.length, minutes: sum(week) },
    previousMinutes: sum(previous),
    people: memberIds.map((id) => ({
      id,
      count: week.filter((r) => r.memberIds.includes(id)).length,
      minutes: split.perMember.get(id) ?? 0,
      alone: split.individual.get(id) ?? 0,
      share: split.share.get(id) ?? 0,
    })),
    joint: { count: week.filter((r) => r.isJoint).length, minutes: split.joint },
    topRoom: topName ? { name: topName, minutes: topMinutes! } : null,
    next: {
      count: nextWeek.length,
      minutes: nextWeek.reduce((s, o) => s + o.estMinutes, 0),
      perMember,
      joint,
      rotation,
    },
  };
}

/** El próximo domingo a las 19:00 (el de esta semana si aún no ha pasado). */
export function weeklyNoticeAt(now: Date, minutes = WEEKLY_NOTICE_MINUTES): Date {
  const sunday = parseISODate(addDays(startOfWeek(toISODate(now)), 6));
  sunday.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  if (sunday.getTime() > now.getTime()) return sunday;
  sunday.setDate(sunday.getDate() + 7);
  return sunday;
}

/** Texto de la notificación del domingo. */
export function weeklyNoticeText(
  s: WeeklySummary,
  names: Map<string, string>,
): { title: string; body: string } {
  const title = 'Resumen de la semana';
  if (s.done.count === 0) {
    return {
      title,
      body: `Esta semana no se ha apuntado nada. La próxima: ${s.next.count} tareas, unos ${s.next.minutes} min.`,
    };
  }
  const who =
    s.people.length > 1
      ? ' · ' + s.people.map((p) => `${names.get(p.id) ?? '¿?'} ${p.minutes} min`).join(', ')
      : '';
  return {
    title,
    body: `${s.done.count} tareas hechas (${s.done.minutes} min)${who}. La próxima semana: ${s.next.count} tareas, unos ${s.next.minutes} min.`,
  };
}
