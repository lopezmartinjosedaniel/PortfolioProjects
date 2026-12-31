import { isAwayFor, taskWindow, type Absence } from './absences';
import { addDays, diffDays, type ISODate } from './dates';
import type { Occurrence } from './forecast';
import { eligibleAmong } from './eligible';
import { pickAssignee, recordLoad, type Preference } from './rotation';

/** Días que cubre el reparto: hoy y los 6 siguientes. */
export const PLAN_DAYS = 7;

export type PlanTask = {
  id: string;
  intensity: 1 | 2 | 3;
  frequencyDays: number;
  mode: 'rotating' | 'fixed' | 'joint';
  fixedMemberId: string | null;
  /** Pendiente del hogar: sin responsable tras una petición rechazada o caducada. */
  openToAll: boolean;
  /** «Quién puede hacerla» (0.101, SB6): ids separados por comas; null o ausente = todas. */
  eligibleMemberIds?: string | null;
  /** Momento del día (0.96): con ausencias por horas, quién está a ese rato. */
  dayPart?: string | null;
  /** Tarea a la que sigue (0.105, RF3): en un empate, quien hace la anterior hace esta. */
  afterTaskId?: string | null;
  /** Orden lógico (0.105, DL3): las que van justo antes o después, si caen el mismo día. */
  orderWith?: string[];
};

export type PlanOverride = { taskId: string; onDate: ISODate; memberId: string };

/**
 * Cómo se decidió quién la hace:
 * - current: es la próxima vez y ya tiene responsable (lo que se ve en Hoy).
 * - fixed: tarea fija de esa persona.
 * - proposed: la propone el reparto por carga.
 * - manual: elegida a mano en el reparto.
 * - joint: conjunta, de todos los que están.
 * - open: pendiente del hogar, para quien pueda.
 * - nobody: ese día no hay nadie en casa.
 */
export type PlanSource = 'current' | 'fixed' | 'proposed' | 'manual' | 'joint' | 'open' | 'nobody';

export type PlanItem = {
  taskId: string;
  date: ISODate;
  first: boolean;
  overdue: boolean;
  estMinutes: number;
  /** Quién la hará (null en conjuntas, pendientes del hogar o si no hay nadie). */
  memberId: string | null;
  source: PlanSource;
  /** Se puede cambiar a mano (no las conjuntas ni los días sin nadie). */
  editable: boolean;
};

export type PlanInput = {
  occurrences: Occurrence[];
  tasks: Map<string, PlanTask>;
  /** Personas del hogar, por orden de entrada. */
  memberIds: string[];
  absences: Absence[];
  /** Carga de 14 días de cada persona (currentLoads). */
  loads: Map<string, number>;
  /** Último día en que cada persona hizo cada tarea. */
  lastDoneBy: Map<string, Map<string, ISODate>>;
  /** Me gusta / prefiero evitar de cada persona, por tarea. */
  preferences: Map<string, Map<string, Preference>>;
  overrides: PlanOverride[];
  /** Peso de cada persona (0.99, QE3): la carga se compara dividida por él. */
  weights?: Map<string, number> | null;
};

export type WeekPlan = {
  items: PlanItem[];
  /** Minutos previstos de cada persona en la semana (las conjuntas cuentan para cada uno). */
  minutes: Map<string, number>;
  /** Minutos de lo que aún no tiene a nadie (pendiente del hogar o días sin nadie). */
  unassigned: number;
};

/** Id de un cambio a mano: una vez concreta de una tarea. */
export function overrideId(taskId: string, date: ISODate): string {
  return `${taskId}:${date}`;
}

/**
 * Cambio a mano que corresponde a una vez de una tarea que toca `due`. Si la tarea se hizo
 * antes o después de lo previsto, su siguiente vez se mueve: vale el cambio más cercano
 * dentro de media frecuencia (en las diarias, solo el del mismo día).
 */
export function overrideFor<T extends Pick<PlanOverride, 'onDate'>>(
  overrides: T[],
  due: ISODate,
  frequencyDays: number,
): T | null {
  const margin = Math.floor((Math.max(1, frequencyDays) - 1) / 2);
  let best: T | null = null;
  let bestGap = Infinity;
  for (const o of overrides) {
    const gap = Math.abs(diffDays(o.onDate, due));
    if (gap <= margin && gap < bestGap) {
      best = o;
      bestGap = gap;
    }
  }
  return best;
}

/**
 * Reparto de la semana: lo previsto día a día con quién lo hará. Lo que ya tiene
 * responsable se respeta; las veces siguientes de las rotativas se reparten simulando la
 * rotación (a quien menos carga lleve, sumando lo que se le va asignando en la semana),
 * y los cambios a mano mandan sobre todo lo demás.
 */
export function planWeek(input: PlanInput): WeekPlan {
  const { tasks, memberIds, absences, preferences } = input;
  const weightOf = (id: string) => input.weights?.get(id) ?? 1;
  // Carga comparable: dividida por el peso de cada persona (1 = a partes iguales).
  const loads = new Map(memberIds.map((id) => [id, (input.loads.get(id) ?? 0) / weightOf(id)]));
  const lastDone = new Map(
    [...input.lastDoneBy].map(([taskId, byMember]) => [taskId, new Map(byMember)]),
  );
  const overridesByTask = new Map<string, PlanOverride[]>();
  for (const o of input.overrides) {
    const list = overridesByTask.get(o.taskId) ?? [];
    list.push(o);
    overridesByTask.set(o.taskId, list);
  }
  const minutes = new Map(memberIds.map((id) => [id, 0]));
  let unassigned = 0;
  // Encadenadas (RF3): quién hace cada tarea la vez más reciente del reparto, para que en un
  // empate la siguiente de la cadena vaya a quien hace la anterior (o al revés).
  const latestDoer = new Map<string, string>();
  // Quién hace cada tarea cada día del reparto (para el orden lógico, que es del mismo día).
  const doerOn = new Map<string, string>();
  const chainFor = (task: PlanTask, date: ISODate): Map<string, number> => {
    const out = new Map<string, number>();
    const add = (id: string | undefined) => {
      if (id) out.set(id, (out.get(id) ?? 0) + 1);
    };
    if (task.afterTaskId) add(latestDoer.get(task.afterTaskId));
    for (const t of tasks.values()) if (t.afterTaskId === task.id) add(latestDoer.get(t.id));
    for (const id of task.orderWith ?? []) add(doerOn.get(`${id}@${date}`));
    return out;
  };
  for (const [taskId, byMember] of lastDone) {
    let best: [string, ISODate] | null = null;
    for (const [id, day] of byMember) if (!best || day > best[1]) best = [id, day];
    if (best) latestDoer.set(taskId, best[0]);
  }

  const items: PlanItem[] = [];
  const ordered = [...input.occurrences].sort(
    (a, b) => a.date.localeCompare(b.date) || Number(b.first) - Number(a.first),
  );
  for (const o of ordered) {
    const task = tasks.get(o.taskId);
    if (!task) continue;
    const window = taskWindow({
      pinnedMinutes: o.timeMinutes,
      dayPart: task.dayPart,
      estMinutes: o.estMinutes,
    });
    const present = memberIds.filter((id) => !isAwayFor(absences, id, o.date, window));
    const base = {
      taskId: o.taskId,
      date: o.date,
      first: o.first,
      overdue: o.overdue,
      estMinutes: o.estMinutes,
    };
    const load = recordLoad({ minutes: o.estMinutes, intensity: task.intensity });

    if (task.mode === 'joint') {
      items.push({ ...base, memberId: null, source: 'joint', editable: false });
      for (const id of present) {
        loads.set(id, (loads.get(id) ?? 0) + load / weightOf(id));
        minutes.set(id, (minutes.get(id) ?? 0) + o.estMinutes);
      }
      continue;
    }
    // Quién puede hacerla (SB6): si no está nadie de esas personas, queda sin asignar.
    const able = eligibleAmong(present, task.eligibleMemberIds);
    if (able.length === 0) {
      items.push({ ...base, memberId: null, source: 'nobody', editable: false });
      unassigned += o.estMinutes;
      continue;
    }

    const manual = overrideFor(overridesByTask.get(o.taskId) ?? [], o.date, task.frequencyDays);
    let memberId: string | null = null;
    let source: PlanSource;
    if (manual && memberIds.includes(manual.memberId)) {
      memberId = manual.memberId;
      source = 'manual';
    } else if (o.first && task.openToAll) {
      source = 'open';
    } else if (o.first && o.who.kind === 'member') {
      memberId = o.who.memberId;
      source = 'current';
    } else if (task.mode === 'fixed' && task.fixedMemberId && able.includes(task.fixedMemberId)) {
      memberId = task.fixedMemberId;
      source = 'fixed';
    } else {
      memberId = pickAssignee(
        able,
        loads,
        lastDone.get(o.taskId) ?? new Map(),
        preferences.get(o.taskId) ?? new Map(),
        { chain: chainFor(task, o.date) },
      );
      source = 'proposed';
    }

    items.push({ ...base, memberId, source, editable: true });
    if (memberId) {
      loads.set(memberId, (loads.get(memberId) ?? 0) + load / weightOf(memberId));
      minutes.set(memberId, (minutes.get(memberId) ?? 0) + o.estMinutes);
      const byMember = lastDone.get(o.taskId) ?? new Map<string, ISODate>();
      byMember.set(memberId, o.date);
      lastDone.set(o.taskId, byMember);
      latestDoer.set(o.taskId, memberId);
      doerOn.set(`${o.taskId}@${o.date}`, memberId);
    } else {
      unassigned += o.estMinutes;
    }
  }
  return { items, minutes, unassigned };
}

/** Último día del reparto que empieza hoy. */
export function planEnd(today: ISODate): ISODate {
  return addDays(today, PLAN_DAYS - 1);
}

/**
 * Lo justo del reparto: la diferencia de minutos entre quien más y quien menos tiene,
 * en porcentaje de la media (0 = igual para todos). null con menos de dos personas.
 * Con un porcentaje acordado (0.99, QE3), los minutos de cada persona se dividen por su peso:
 * 0 = cada uno tiene lo que se acordó.
 */
export function planImbalance(
  minutes: Map<string, number>,
  memberIds: string[],
  weights?: Map<string, number> | null,
): number | null {
  if (memberIds.length < 2) return null;
  const values = memberIds.map((id) => (minutes.get(id) ?? 0) / (weights?.get(id) ?? 1));
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  if (mean === 0) return 0;
  return Math.round(((Math.max(...values) - Math.min(...values)) / mean) * 100);
}

/** «45 min», «1 h», «2 h 10 min». */
export function durationLabel(minutes: number): string {
  const m = Math.round(minutes);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest ? `${h} h ${rest} min` : `${h} h`;
}

/** Cómo de justo es el reparto, en palabras. */
export function imbalanceLabel(imbalance: number | null): string | null {
  if (imbalance === null) return null;
  if (imbalance <= 20) return 'Reparto equilibrado';
  if (imbalance <= 50) return 'Reparto algo desigual';
  return 'Reparto desigual';
}
