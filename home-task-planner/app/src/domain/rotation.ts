import { addDays, diffDays, type ISODate } from './dates';

/** Factor de carga por intensidad (espec. §4). */
export const INTENSITY_FACTOR = { 1: 1, 2: 1.25, 3: 1.5 } as const;

export const LOAD_WINDOW_DAYS = 14;

/** Margen dentro del cual dos cargas se consideran empatadas (espec. §4: 15 %). */
export const LOAD_TIE_MARGIN = 0.15;

export type LoadMember = {
  id: string;
  /** Día en que entró en el hogar. */
  joinedOn: ISODate;
  /** Días ausente dentro de la ventana (no cuentan como presentes). */
  awayDays?: number;
};

export type LoadRecord = {
  doneOn: ISODate;
  minutes: number;
  intensity: 1 | 2 | 3;
  /** Quién la hizo; en una conjunta, todos los participantes. */
  memberIds: string[];
};

/** Carga de un registro: minutos × factor de intensidad. */
export function recordLoad(r: Pick<LoadRecord, 'minutes' | 'intensity'>): number {
  return r.minutes * INTENSITY_FACTOR[r.intensity];
}

/**
 * Carga de cada persona en los últimos 14 días (espec. §4).
 * Las conjuntas cuentan enteras para cada participante.
 * Quien lleva menos de 14 días se escala a 14 (`÷ días presentes × 14`):
 * así una persona nueva entra con una carga comparable y no acapara tareas.
 */
export function memberLoads(
  members: LoadMember[],
  records: LoadRecord[],
  today: ISODate,
): Map<string, number> {
  const from = addDays(today, -(LOAD_WINDOW_DAYS - 1));
  const totals = new Map(members.map((m) => [m.id, 0]));
  for (const r of records) {
    if (r.doneOn < from || r.doneOn > today) continue;
    const load = recordLoad(r);
    for (const id of r.memberIds) {
      if (totals.has(id)) totals.set(id, totals.get(id)! + load);
    }
  }
  const out = new Map<string, number>();
  for (const m of members) {
    const sinceJoin = Math.min(LOAD_WINDOW_DAYS, diffDays(m.joinedOn, today) + 1);
    const present = Math.max(1, sinceJoin - (m.awayDays ?? 0));
    out.set(m.id, (totals.get(m.id)! / present) * LOAD_WINDOW_DAYS);
  }
  return out;
}

/**
 * A quién le toca una tarea rotativa: a quien menos carga lleve.
 * Si las cargas están a menos de un 15 %, se considera empate y gana quien la hizo
 * hace más tiempo (o nunca); después, el orden de la lista.
 * Dentro del empate, las preferencias del formulario (fase 5) mandan antes que eso:
 * primero quien marcó «me gusta» y por último quien marcó «prefiero evitar».
 */
export type Preference = 'like' | 'avoid';

export function pickAssignee(
  candidates: string[],
  loads: Map<string, number>,
  lastDoneBy: Map<string, ISODate>,
  preferences: Map<string, Preference> = new Map(),
): string | null {
  if (candidates.length === 0) return null;
  const load = (id: string) => loads.get(id) ?? 0;
  const min = Math.min(...candidates.map(load));
  const tied = candidates.filter((id) => load(id) <= min * (1 + LOAD_TIE_MARGIN) + 1e-9);
  const pool = tied.length > 0 ? tied : candidates;
  const prefRank = (id: string) => {
    const p = preferences.get(id);
    return p === 'like' ? 0 : p === 'avoid' ? 2 : 1;
  };
  return [...pool].sort((a, b) => {
    if (prefRank(a) !== prefRank(b)) return prefRank(a) - prefRank(b);
    const la = lastDoneBy.get(a) ?? '';
    const lb = lastDoneBy.get(b) ?? '';
    if (la !== lb) return la < lb ? -1 : 1;
    if (Math.abs(load(a) - load(b)) > 1e-9) return load(a) - load(b);
    return candidates.indexOf(a) - candidates.indexOf(b);
  })[0];
}

/** Puntos mostrados: round(carga / 10). */
export function loadPoints(load: number): number {
  return Math.round(load / 10);
}
