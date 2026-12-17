import { isAway, type Absence } from './absences';
import type { ISODate } from './dates';
import { LOAD_TIE_MARGIN, pickAssignee, recordLoad, type Preference } from './rotation';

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
};

export type RebalanceChange = {
  taskId: string;
  title: string;
  from: string | null;
  to: string;
  /** Por qué va con esa persona, si no es solo por carga: se hace seguida de otra o en la misma habitación. */
  with?: { kind: 'chain' | 'room'; title: string };
};

/** Peso de cada afinidad: lo encadenado se hace seguido, así que pesa más que la habitación. */
const CHAIN_WEIGHT = 2;
const ROOM_WEIGHT = 1;

export type Rebalance = {
  changes: RebalanceChange[];
  /** Minutos de la semana por persona (hecho + pendiente), antes y después. */
  before: Map<string, number>;
  after: Map<string, number>;
};

export function rebalanceWeek(input: RebalanceInput): Rebalance {
  const { memberIds, absences, today } = input;
  const doneMinutes = (id: string) => input.done.get(id)?.minutes ?? 0;
  const loads = new Map(memberIds.map((id) => [id, input.done.get(id)?.load ?? 0]));
  const before = new Map(memberIds.map((id) => [id, doneMinutes(id)]));
  const after = new Map(memberIds.map((id) => [id, doneMinutes(id)]));
  const add = (map: Map<string, number>, id: string | null, value: number) => {
    if (id && map.has(id)) map.set(id, map.get(id)! + value);
  };
  const loadOf = (t: RebalanceTask) =>
    recordLoad({ minutes: t.estMinutes, intensity: t.intensity });
  const dayOf = (t: RebalanceTask) => (t.due < today ? today : t.due);
  const presentOn = (day: ISODate) => memberIds.filter((id) => !isAway(absences, id, day));

  // Lo que cada persona ya hace cada día, para juntar lo que se hace seguido.
  const byDay = new Map<ISODate, { memberId: string; task: RebalanceTask }[]>();
  const place = (t: RebalanceTask, memberId: string) => {
    const list = byDay.get(dayOf(t)) ?? [];
    list.push({ memberId, task: t });
    byDay.set(dayOf(t), list);
  };
  const linked = (a: RebalanceTask, b: RebalanceTask): 'chain' | 'room' | null => {
    if (a.afterTaskId === b.id || b.afterTaskId === a.id) return 'chain';
    if (a.roomId && a.roomId === b.roomId) return 'room';
    return null;
  };
  /** Afinidad de una persona con la tarea ese día, y la tarea que más la justifica. */
  const affinity = (t: RebalanceTask, memberId: string) => {
    let score = 0;
    let best: RebalanceChange['with'];
    for (const p of byDay.get(dayOf(t)) ?? []) {
      if (p.memberId !== memberId || p.task.id === t.id) continue;
      const kind = linked(t, p.task);
      if (!kind) continue;
      score += kind === 'chain' ? CHAIN_WEIGHT : ROOM_WEIGHT;
      if (!best || (kind === 'chain' && best.kind === 'room')) best = { kind, title: p.task.title };
    }
    return { score, best };
  };

  // Lo que no se mueve pesa primero: así lo movible compensa.
  for (const t of input.tasks) {
    if (t.movable) {
      add(before, t.memberId, t.estMinutes);
      continue;
    }
    if (!t.joint && t.memberId) place(t, t.memberId);
    const load = loadOf(t);
    const who = t.joint ? presentOn(dayOf(t)) : t.memberId ? [t.memberId] : [];
    for (const id of who) {
      add(loads, id, load);
      add(before, id, t.estMinutes);
      add(after, id, t.estMinutes);
    }
  }

  // Por día; dentro del día, las grandes primero (se reparten mejor).
  const movable = input.tasks
    .filter((t) => t.movable)
    .sort(
      (a, b) =>
        dayOf(a).localeCompare(dayOf(b)) || loadOf(b) - loadOf(a) || a.id.localeCompare(b.id),
    );
  const changes: RebalanceChange[] = [];
  for (const t of movable) {
    const present = presentOn(dayOf(t));
    const load = (id: string) => loads.get(id) ?? 0;
    const min = Math.min(...present.map(load));
    const tied = present.filter((id) => load(id) <= min * (1 + LOAD_TIE_MARGIN) + 1e-9);
    // Entre los empatados, quien ya tiene algo seguido o al lado ese día.
    const scored = tied.map((id) => ({ id, ...affinity(t, id) }));
    const top = Math.max(0, ...scored.map((s) => s.score));
    const near = top > 0 ? scored.filter((s) => s.score === top) : [];
    // Si quien la tiene está en el empate (y no hay alguien mejor situado), se queda.
    const keep =
      t.memberId !== null &&
      tied.includes(t.memberId) &&
      (near.length === 0 || near.some((s) => s.id === t.memberId));
    const pool = near.length > 0 ? near.map((s) => s.id) : present;
    const to = keep
      ? t.memberId
      : (pickAssignee(
          pool,
          loads,
          input.lastDoneBy.get(t.id) ?? new Map(),
          input.preferences.get(t.id) ?? new Map(),
        ) ?? t.memberId);
    if (!to) continue;
    add(loads, to, loadOf(t));
    add(after, to, t.estMinutes);
    place(t, to);
    if (to !== t.memberId) {
      const why = near.find((s) => s.id === to)?.best;
      changes.push({
        taskId: t.id,
        title: t.title,
        from: t.memberId,
        to,
        ...(why ? { with: why } : {}),
      });
    }
  }
  return { changes, before, after };
}

/** « (seguida de «X»)» o « (con «X», misma habitación)» para la lista de cambios; vacío si es solo por carga. */
export function changeWhy(c: RebalanceChange): string {
  if (!c.with) return '';
  return c.with.kind === 'chain'
    ? ` (se hace seguida de «${c.with.title}»)`
    : ` (con «${c.with.title}», misma habitación)`;
}
