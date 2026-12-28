import type { DayState } from './achievements';
import { startOfWeek } from './calendar';
import type { ISODate } from './dates';

/**
 * Retos del hogar (diarios, semanales y mensuales): vuelven a empezar cada día, semana o mes.
 * Las metas se ajustan a lo que pide vuestra casa (las tareas y su frecuencia), para que no
 * sean imposibles ni regaladas. Como los logros, son siempre del hogar entero.
 */

export type Period = 'dia' | 'semana' | 'mes';
/** Trofeo de cada reto: bronce el diario, plata el semanal, oro el mensual, platino los logros. */
export type Tier = 'bronce' | 'plata' | 'oro' | 'platino';

export const PERIOD_TIER: Record<Period, Tier> = { dia: 'bronce', semana: 'plata', mes: 'oro' };
export const PERIOD_LABEL: Record<Period, string> = {
  dia: 'Hoy',
  semana: 'Esta semana',
  mes: 'Este mes',
};

export type ChallengeInput = {
  today: ISODate;
  /** Lo hecho desde el principio de la semana o del mes (lo que empiece antes) hasta hoy. */
  records: { doneOn: ISODate; minutes: number; roomId: string }[];
  /** Tareas que se repiten (para ajustar las metas) y la habitación de cada una. */
  tasks: { frequencyDays: number; estMinutes: number; roomId: string }[];
  /** Ahora mismo no hay vencidas ni nada pendiente para hoy. */
  todayClear: boolean;
  /** Estado de cada día ya terminado de la semana y del mes (ver logros). */
  dayStates: Map<ISODate, DayState>;
};

export type Challenge = {
  id: string;
  period: Period;
  periodKey: string;
  tier: Tier;
  title: string;
  description: string;
  value: number;
  target: number;
  done: boolean;
};

const round5 = (n: number) => Math.round(n / 5) * 5;

export function periodKey(period: Period, today: ISODate): string {
  if (period === 'dia') return today;
  if (period === 'semana') return startOfWeek(today);
  return today.slice(0, 7);
}

/** Primer día que hay que leer para evaluar los retos de hoy. */
export function challengesFrom(today: ISODate): ISODate {
  const week = startOfWeek(today);
  const month = `${today.slice(0, 7)}-01`;
  return week < month ? week : month;
}

export function evaluateChallenges(input: ChallengeInput): Challenge[] {
  const { today, records, tasks, todayClear, dayStates } = input;
  const week = startOfWeek(today);
  const month = `${today.slice(0, 7)}-01`;
  const perDay = tasks.reduce((s, t) => s + 1 / t.frequencyDays, 0);
  const perDayMin = tasks.reduce((s, t) => s + t.estMinutes / t.frequencyDays, 0);

  const since = (from: ISODate) => records.filter((r) => r.doneOn >= from && r.doneOn <= today);
  const sum = (rs: typeof records) => rs.reduce((s, r) => s + r.minutes, 0);
  const todays = since(today);
  const weeks = since(week);
  const months = since(month);
  const states = (from: ISODate) =>
    [...dayStates].filter(([d]) => d >= from && d < today).map(([, s]) => s);
  const weekStates = states(week);
  const monthStates = states(month);
  const rooms = [...new Set(tasks.map((t) => t.roomId))];
  const roomsDone = new Set(weeks.map((r) => r.roomId));

  const make = (
    period: Period,
    id: string,
    title: string,
    description: string,
    value: number,
    target: number,
  ): Challenge => ({
    id: `${period}:${id}`,
    period,
    periodKey: periodKey(period, today),
    tier: PERIOD_TIER[period],
    title,
    description,
    value: Math.min(value, target),
    target,
    done: value >= target,
  });

  const dayTasks = Math.max(2, Math.round(perDay * 0.8));
  const dayMinutes = Math.max(15, round5(perDayMin * 0.8));
  const weekTasks = Math.max(5, Math.round(perDay * 7 * 0.8));
  const monthTasks = Math.max(20, Math.round(perDay * 30 * 0.8));
  const monthHours = Math.max(2, Math.round((perDayMin * 30 * 0.8) / 60));
  const weekLate = weekStates.includes('late');

  return [
    make(
      'dia',
      'limpio',
      'Todo hecho',
      'Sin vencidas y sin nada pendiente para hoy',
      todayClear && todays.length > 0 ? 1 : 0,
      1,
    ),
    make('dia', 'ritmo', 'Buen ritmo', `${dayTasks} tareas hechas hoy`, todays.length, dayTasks),
    make('dia', 'tiempo', 'Manos a la obra', `${dayMinutes} minutos hoy`, sum(todays), dayMinutes),
    make(
      'semana',
      'casa',
      'Toda la casa',
      'Algo hecho en cada habitación esta semana',
      rooms.filter((r) => roomsDone.has(r)).length,
      Math.max(1, rooms.length),
    ),
    make(
      'semana',
      'tareas',
      'Semana productiva',
      `${weekTasks} tareas esta semana`,
      weeks.length,
      weekTasks,
    ),
    make(
      'semana',
      'aldia',
      'Semana al día',
      '5 días al día esta semana, sin ninguno con vencidas',
      weekLate ? 0 : weekStates.filter((s) => s === 'ok').length,
      5,
    ),
    make(
      'mes',
      'tareas',
      'Mes productivo',
      `${monthTasks} tareas este mes`,
      months.length,
      monthTasks,
    ),
    make(
      'mes',
      'horas',
      'Horas de casa',
      `${monthHours} horas este mes`,
      Math.floor(sum(months) / 60),
      monthHours,
    ),
    make(
      'mes',
      'aldia',
      'Mes al día',
      '20 días al día este mes',
      monthStates.filter((s) => s === 'ok').length,
      20,
    ),
  ];
}

/** Identificador de un reto conseguido en su periodo («semana:casa@2026-12-07»). */
export const challengeUnlockId = (c: Challenge) => `${c.id}@${c.periodKey}`;

/** Quita de los vistos los de periodos que ya terminaron (para que la lista no crezca). */
export function pruneSeen(seen: string[], today: ISODate): string[] {
  const current = new Set((['dia', 'semana', 'mes'] as Period[]).map((p) => periodKey(p, today)));
  return seen.filter((id) => current.has(id.split('@')[1] ?? ''));
}
