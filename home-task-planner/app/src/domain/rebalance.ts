import { isAwayFor, type Absence, type TimeWindow } from './absences';
import type { ISODate } from './dates';
import {
  busyLimit,
  compareKeys,
  rankTied,
  recordLoad,
  STRONG_KEYS,
  tieKeys,
  tiedByLoad,
  type Preference,
  type TieContext,
  type TieInfo,
} from './rotation';

/**
 * «Recalcular reparto» (0.39): vuelve a repartir lo pendiente de esta semana teniendo en
 * cuenta lo que cada persona ya ha hecho desde el lunes. Sin base de datos.
 *
 * El reparto normal decide al completar cada tarea, con la carga de 14 días; si la semana
 * se tuerce (alguien hizo mucho, alguien estuvo fuera), lo ya asignado no se entera. Esto
 * parte de lo hecho en la semana y asigna lo pendiente de una en una a quien menos lleve,
 * sumando lo que se le va dando, para que la semana quede lo más pareja posible.
 *
 * Logística (0.45): entre quienes van parejos (a menos de un 15 % de carga), cada tarea
 * rotativa va a quien ese día ya tiene una tarea encadenada con ella (se hacen seguidas) o
 * en la misma habitación: menos idas y venidas por la casa.
 */

export type RebalanceTask = {
  id: string;
  title: string;
  /** Cuándo toca (las vencidas, antes de hoy). */
  due: ISODate;
  estMinutes: number;
  intensity: 1 | 2 | 3;
  /** Responsable actual. */
  memberId: string | null;
  /**
   * Si se puede mover: rotativa, sin cambio a mano ni petición pendiente. Las demás cuentan
   * para la carga de quien las tiene, pero no cambian.
   */
  movable: boolean;
  /** Conjunta: cuenta para todos los que estén. */
  joint?: boolean;
  /** Habitación (para juntar lo de la misma habitación). */
  roomId?: string;
  /** Tarea a la que sigue (encadenada). */
  afterTaskId?: string | null;
  /** Orden lógico (0.105, DL3): tareas que van justo antes o después el mismo día. */
  orderWith?: string[];
  /** Cuándo se hace ese día (0.96): con ausencias por horas, quién está a ese rato. */
  window?: TimeWindow | null;
};

export type RebalanceInput = {
  tasks: RebalanceTask[];
  /** Personas del hogar, por orden de entrada. */
  memberIds: string[];
  absences: Absence[];
  today: ISODate;
  /** Lo hecho esta semana por cada persona: minutos y carga (minutos × intensidad). */
  done: Map<string, { minutes: number; load: number }>;
  lastDoneBy: Map<string, Map<string, ISODate>>;
  preferences: Map<string, Map<string, Preference>>;
  /** Por tarea (0.84): racha, rutina, tareas en esa habitación y de ese tipo. */
  context?: Map<string, TieContext>;
  /** Minutos de tareas intensas hechos en los últimos 7 días por cada persona (RA3). */
  heavyDone?: Map<string, number>;
  /**
   * Carga de partida (0.86, RV4): la de 14 días, como al hacer una tarea. Sin ella, la carga
   * de lo hecho esta semana (`done`).
   */
  baseLoads?: Map<string, number>;
  /**
   * Peso de cada persona (0.99, QE3, «Cómo repartimos»): la carga se compara dividida por él.
   * Sin pesos, a partes iguales.
   */
  weights?: Map<string, number> | null;
};

export type RebalanceChange = {
  taskId: string;
  title: string;
  from: string | null;
  to: string;
  /** Por qué va con esa persona, si no es solo por carga: se hace seguida de otra o en la misma habitación. */
  with?: { kind: 'chain' | 'room'; title: string };
  /** Criterio que decide el cambio (0.84). */
  reason?: ChangeReason;
};

/**
 * Por qué cambia una tarea de persona (0.84, RA7): el primer criterio del desempate en que
 * gana quien la recibe; 'load' si es solo por carga.
 */
export type ChangeReason =
  'load' | 'rotation' | 'home' | 'busyDay' | 'chain' | 'room' | 'habit' | 'heavy' | 'preference';

const REASON_BY_KEY: ChangeReason[] = [
  'rotation',
  'home',
  'busyDay',
  'chain',
  'room',
  'habit',
  'habit',
  'heavy',
  'preference',
];

export function changeReason(
  from: string | null,
  to: string,
  tied: string[],
  info: TieInfo,
): ChangeReason {
  if (!from || !tied.includes(from)) return 'load';
  const a = tieKeys(to, info);
  const b = tieKeys(from, info);
  for (let i = 0; i < REASON_BY_KEY.length; i++) {
    if (Math.abs(a[i] - b[i]) > 1e-9) return a[i] < b[i] ? REASON_BY_KEY[i] : 'load';
  }
  return 'load';
}

export type Rebalance = {
  changes: RebalanceChange[];
  /** Minutos de la semana por persona (hecho + pendiente), antes y después. */
  before: Map<string, number>;
  after: Map<string, number>;
};

export function rebalanceWeek(input: RebalanceInput): Rebalance {
  const { memberIds, absences, today } = input;
  const doneMinutes = (id: string) => input.done.get(id)?.minutes ?? 0;
  const weightOf = (id: string) => input.weights?.get(id) ?? 1;
  // Carga comparable: dividida por el peso de cada persona (1 = a partes iguales).
  const loads = new Map(
    memberIds.map((id) => [
      id,
      (input.baseLoads ? (input.baseLoads.get(id) ?? 0) : (input.done.get(id)?.load ?? 0)) /
        weightOf(id),
    ]),
  );
  const addLoad = (id: string | null, value: number) => {
    if (id && loads.has(id)) loads.set(id, loads.get(id)! + value / weightOf(id));
  };
  const before = new Map(memberIds.map((id) => [id, doneMinutes(id)]));
  const after = new Map(memberIds.map((id) => [id, doneMinutes(id)]));
  const add = (map: Map<string, number>, id: string | null, value: number) => {
    if (id && map.has(id)) map.set(id, map.get(id)! + value);
  };
  const loadOf = (t: RebalanceTask) =>
    recordLoad({ minutes: t.estMinutes, intensity: t.intensity });
  const dayOf = (t: RebalanceTask) => (t.due < today ? today : t.due);
  const presentOn = (day: ISODate, window: TimeWindow | null = null) =>
    memberIds.filter((id) => !isAwayFor(absences, id, day, window));

  // Lo que cada persona ya hace cada día, para juntar lo que se hace seguido.
  const byDay = new Map<ISODate, { memberId: string; task: RebalanceTask }[]>();
  const place = (t: RebalanceTask, memberId: string) => {
    const list = byDay.get(dayOf(t)) ?? [];
    list.push({ memberId, task: t });
    byDay.set(dayOf(t), list);
  };
  const linked = (a: RebalanceTask, b: RebalanceTask): 'chain' | 'order' | 'room' | null => {
    if (a.afterTaskId === b.id || b.afterTaskId === a.id) return 'chain';
    if (a.orderWith?.includes(b.id) || b.orderWith?.includes(a.id)) return 'order';
    if (a.roomId && a.roomId === b.roomId) return 'room';
    return null;
  };
  /** Afinidad de una persona con la tarea ese día, y la tarea que más la justifica. */
  const affinity = (t: RebalanceTask, memberId: string) => {
    let chain = 0;
    let room = 0;
    let best: RebalanceChange['with'];
    // Encadenadas (0.105, RF2): cuentan aunque se hagan otro día de la semana.
    const all = [...byDay.entries()].flatMap(([day, list]) =>
      list.filter((p) => day === dayOf(t) || linked(t, p.task) === 'chain'),
    );
    for (const p of all) {
      if (p.memberId !== memberId || p.task.id === t.id) continue;
      const kind = linked(t, p.task);
      if (!kind) continue;
      // El orden lógico (solo el mismo día) cuenta como una cadena.
      const k = kind === 'order' ? 'chain' : kind;
      if (k === 'chain') chain++;
      else room++;
      if (!best || (k === 'chain' && best.kind === 'room')) best = { kind: k, title: p.task.title };
    }
    return { chain, room, best };
  };

  // Minutos intensos de la semana (RA3): lo hecho, lo que no se mueve y lo que se va dando.
  const heavy = new Map(input.heavyDone ?? []);
  // Lo que no se mueve pesa primero: así lo movible compensa.
  for (const t of input.tasks) {
    if (t.movable) {
      add(before, t.memberId, t.estMinutes);
      continue;
    }
    if (!t.joint && t.memberId) place(t, t.memberId);
    if (!t.joint && t.memberId && t.intensity === 3) {
      heavy.set(t.memberId, (heavy.get(t.memberId) ?? 0) + t.estMinutes);
    }
    const load = loadOf(t);
    const who = t.joint ? presentOn(dayOf(t), t.window) : t.memberId ? [t.memberId] : [];
    for (const id of who) {
      addLoad(id, load);
      add(before, id, t.estMinutes);
      add(after, id, t.estMinutes);
    }
  }

  // Días cargados (RV5): media diaria por persona del hogar con lo que hay en la semana.
  let weekTotal = 0;
  for (const t of input.tasks) if (!t.joint && t.memberId) weekTotal += t.estMinutes;
  const dayLimit = busyLimit(weekTotal / Math.max(1, memberIds.length) / 7);
  const limitOf = (_id: string) => dayLimit;
  const minutesOn = (day: ISODate, id: string) =>
    (byDay.get(day) ?? [])
      .filter((p) => p.memberId === id)
      .reduce((sum, p) => sum + p.task.estMinutes, 0);

  // Por día; dentro del día, las grandes primero (se reparten mejor).
  const movable = input.tasks
    .filter((t) => t.movable)
    .sort(
      (a, b) =>
        dayOf(a).localeCompare(dayOf(b)) || loadOf(b) - loadOf(a) || a.id.localeCompare(b.id),
    );
  const changes: RebalanceChange[] = [];
  for (const t of movable) {
    const present = presentOn(dayOf(t), t.window);
    if (present.length === 0) continue;
    const tied = tiedByLoad(present, loads);
    // Afinidad de ese día con lo que ya tiene cada uno (encadenadas, misma habitación).
    const chain = new Map<string, number>();
    const roomToday = new Map<string, number>();
    const bests = new Map<string, RebalanceChange['with']>();
    for (const id of tied) {
      const a = affinity(t, id);
      chain.set(id, a.chain);
      roomToday.set(id, a.room);
      if (a.best) bests.set(id, a.best);
    }
    const heavyTask = t.intensity === 3;
    const info: TieInfo = {
      loads,
      lastDoneBy: input.lastDoneBy.get(t.id) ?? new Map(),
      preferences: input.preferences.get(t.id) ?? new Map(),
      context: {
        ...(input.context?.get(t.id) ?? {}),
        chain,
        roomToday,
        busyDay: new Set(tied.filter((id) => minutesOn(dayOf(t), id) + t.estMinutes > limitOf(id))),
        heavyMinutes: heavyTask ? heavy : null,
      },
    };
    const best = rankTied(tied, info, present)[0];
    // Estabilidad: si quien la tiene está en el empate y nada importante pide moverla, se queda.
    const keep =
      t.memberId !== null &&
      tied.includes(t.memberId) &&
      compareKeys(tieKeys(t.memberId, info), tieKeys(best, info), STRONG_KEYS) === 0 &&
      (!heavyTask || (heavy.get(t.memberId) ?? 0) - (heavy.get(best) ?? 0) <= t.estMinutes + 1e-9);
    const to = keep ? t.memberId : best;
    if (!to) continue;
    addLoad(to, loadOf(t));
    add(after, to, t.estMinutes);
    if (heavyTask) heavy.set(to, (heavy.get(to) ?? 0) + t.estMinutes);
    place(t, to);
    if (to !== t.memberId) {
      const why = bests.get(to);
      const reason = changeReason(t.memberId, to, tied, info);
      changes.push({
        taskId: t.id,
        title: t.title,
        from: t.memberId,
        to,
        ...(why && (reason === 'chain' || reason === 'room') ? { with: why } : {}),
        reason,
      });
    }
  }
  return { changes, before, after };
}

/** « (seguida de «X»)» o « (con «X», misma habitación)» para la lista de cambios; vacío si es solo por carga. */
export function changeWhy(c: RebalanceChange): string {
  if (c.with) {
    return c.with.kind === 'chain'
      ? ` (se hace seguida de «${c.with.title}»)`
      : ` (con «${c.with.title}», misma habitación)`;
  }
  switch (c.reason) {
    case 'rotation':
      return ' (para que no la haga siempre la misma persona)';
    case 'home':
      return ' (ese día está en casa)';
    case 'busyDay':
      return ' (ese día tiene menos tareas)';
    case 'habit':
      return ' (suele encargarse de esa habitación o de ese tipo de tarea)';
    case 'heavy':
      return ' (lleva menos tareas intensas estos días)';
    case 'preference':
      return ' (le gusta esa tarea)';
    default:
      return '';
  }
}
