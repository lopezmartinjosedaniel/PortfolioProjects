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

export type RebalanceChange = { taskId: string; title: string; from: string | null; to: string };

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

  // Lo que no se mueve pesa primero: así lo movible compensa.
  for (const t of input.tasks) {
    if (t.movable) {
      add(before, t.memberId, t.estMinutes);
      continue;
    }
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
    // Si quien la tiene está en el empate (a menos de un 15 %), se queda: nada de baile.
    const keep =
      t.memberId !== null &&
      present.includes(t.memberId) &&
      load(t.memberId) <= min * (1 + LOAD_TIE_MARGIN) + 1e-9;
    const to = keep
      ? t.memberId
      : (pickAssignee(
          present,
          loads,
          input.lastDoneBy.get(t.id) ?? new Map(),
          input.preferences.get(t.id) ?? new Map(),
        ) ?? t.memberId);
    if (!to) continue;
    add(loads, to, loadOf(t));
    add(after, to, t.estMinutes);
    if (to !== t.memberId) changes.push({ taskId: t.id, title: t.title, from: t.memberId, to });
  }
  return { changes, before, after };
}
