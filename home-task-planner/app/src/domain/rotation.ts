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
  /**
   * Cada cuántos días toca la tarea (0.105, RF1). Si es más que la ventana, su esfuerzo se
   * reparte a lo largo de su frecuencia en vez de contar entero 14 días y desaparecer.
   */
  frequencyDays?: number;
};

/** Frecuencia máxima con la que se reparte el esfuerzo de una tarea (RF1). */
export const MAX_SPREAD_DAYS = 365;

/**
 * Parte de la carga de un registro que cae en la ventana [from, today] (0.105, RF1). Las tareas
 * que tocan cada más días que la ventana reparten su esfuerzo por igual entre los días que
 * cubren: 2 h cada 60 días cuentan 2 min al día durante 60 días. Las demás, enteras si se
 * hicieron dentro de la ventana.
 */
export function loadShare(
  r: Pick<LoadRecord, 'doneOn' | 'frequencyDays'>,
  from: ISODate,
  today: ISODate,
  windowDays: number,
): number {
  if (r.doneOn > today) return 0;
  const freq = Math.min(MAX_SPREAD_DAYS, Math.max(1, Math.round(r.frequencyDays ?? 1)));
  if (freq <= windowDays) return r.doneOn >= from ? 1 : 0;
  const end = addDays(r.doneOn, freq - 1);
  const start = r.doneOn > from ? r.doneOn : from;
  const stop = end < today ? end : today;
  if (start > stop) return 0;
  return (diffDays(start, stop) + 1) / freq;
}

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
  windowDays: number = LOAD_WINDOW_DAYS,
): Map<string, number> {
  const from = addDays(today, -(windowDays - 1));
  const totals = new Map(members.map((m) => [m.id, 0]));
  for (const r of records) {
    const share = loadShare(r, from, today, windowDays);
    if (share === 0) continue;
    const load = recordLoad(r) * share;
    for (const id of r.memberIds) {
      if (totals.has(id)) totals.set(id, totals.get(id)! + load);
    }
  }
  const out = new Map<string, number>();
  for (const m of members) {
    const sinceJoin = Math.min(windowDays, diffDays(m.joinedOn, today) + 1);
    const present = Math.max(1, sinceJoin - (m.awayDays ?? 0));
    out.set(m.id, (totals.get(m.id)! / present) * windowDays);
  }
  return out;
}

/**
 * A quién le toca una tarea rotativa: a quien menos carga lleve.
 * Si las cargas están a menos de un 15 %, se considera empate y lo deciden, por orden
 * (lienzo de UX 23, RA1–RA7, 0.84):
 * 1. la rotación: quien la ha hecho las últimas 3 veces seguidas pasa al final (RA4);
 * 2. quien ese día está en casa según su rutina, antes que quien está fuera (RA6); en las de
 *    mañana, tarde o noche, según su horario a esa hora (0.86, RV3);
 * 2b. quien ese día no pasaría del doble de la media diaria por persona (0.86, RV5);
 * 3. quien hace una tarea encadenada con ella (se hacen seguidas): ese día, en los 7 días por
 *    delante o, la anterior, la última vez que se hizo (0.105, RF2 y RF3);
 * 4. quien ese día ya está en esa habitación (menos idas y venidas);
 * 5. quien más tareas tiene en esa habitación y, después, de ese tipo (RA4, RA5);
 * 6. en las intensas, quien menos minutos intensos lleva en la semana (RA3);
 * 7. las preferencias del formulario: «me gusta» antes, «prefiero evitar» al final;
 * 8. quien la hizo hace más tiempo (o nunca); después, la carga y el orden de la lista.
 */
export type Preference = 'like' | 'avoid';

/**
 * Minutos de un día a partir de los cuales una persona está «cargada» (0.86, RV5): el doble de
 * la media diaria por persona del hogar, y nunca menos de una hora. Es la del hogar y no la
 * propia: con la propia, quien menos tiene se «cargaría» antes y seguiría recibiendo menos.
 */
export const busyLimit = (dailyAverage: number) => Math.max(60, 2 * dailyAverage);

/** Veces seguidas que una persona puede repetir una tarea si hay alguien más (RA4). */
export const MAX_STREAK = 3;

export type TieContext = {
  /** Quién la hizo las últimas veces seguidas, y cuántas. */
  streak?: { memberId: string; count: number } | null;
  /** Quien ese día está fuera de casa (trabajo o estudio) según su rutina. */
  awayFromHome?: Set<string>;
  /** Quien ese día, con esta tarea, pasaría del doble de su media diaria (RV5). */
  busyDay?: Set<string>;
  /** Afinidad ese día: tareas encadenadas con esta que ya tiene cada persona. */
  chain?: Map<string, number>;
  /** Afinidad ese día: tareas de la misma habitación que ya tiene cada persona. */
  roomToday?: Map<string, number>;
  /** Tareas que tiene cada persona en esa habitación. */
  roomCounts?: Map<string, number>;
  /** Tareas que tiene cada persona de ese tipo. */
  categoryCounts?: Map<string, number>;
  /** Solo en las intensas: minutos intensos de la semana de cada persona. */
  heavyMinutes?: Map<string, number> | null;
};

export type TieInfo = {
  loads: Map<string, number>;
  lastDoneBy: Map<string, ISODate>;
  preferences?: Map<string, Preference>;
  context?: TieContext;
};

/** Cuántas claves del desempate son «fuertes»: justifican mover una tarea ya asignada. */
export const STRONG_KEYS = 5;

/** Claves del desempate de una persona (menor = mejor), en el orden de arriba. */
export function tieKeys(id: string, info: TieInfo): number[] {
  const c = info.context ?? {};
  const pref = info.preferences?.get(id);
  const last = info.lastDoneBy.get(id);
  return [
    c.streak && c.streak.memberId === id && c.streak.count >= MAX_STREAK ? 1 : 0,
    c.awayFromHome?.has(id) ? 1 : 0,
    c.busyDay?.has(id) ? 1 : 0,
    -(c.chain?.get(id) ?? 0),
    -(c.roomToday?.get(id) ?? 0),
    -(c.roomCounts?.get(id) ?? 0),
    -(c.categoryCounts?.get(id) ?? 0),
    c.heavyMinutes ? (c.heavyMinutes.get(id) ?? 0) : 0,
    pref === 'like' ? 0 : pref === 'avoid' ? 2 : 1,
    last ? Date.parse(last) / 86_400_000 : -1,
    info.loads.get(id) ?? 0,
  ];
}

export function compareKeys(a: number[], b: number[], upTo = a.length): number {
  for (let i = 0; i < upTo; i++) if (Math.abs(a[i] - b[i]) > 1e-9) return a[i] - b[i];
  return 0;
}

/** Quienes empatan en carga (a menos de un 15 % de la menor). */
export function tiedByLoad(candidates: string[], loads: Map<string, number>): string[] {
  const load = (id: string) => loads.get(id) ?? 0;
  const min = Math.min(...candidates.map(load));
  const tied = candidates.filter((id) => load(id) <= min * (1 + LOAD_TIE_MARGIN) + 1e-9);
  return tied.length > 0 ? tied : candidates;
}

/** Ordena a los empatados de mejor a peor según el desempate. */
export function rankTied(tied: string[], info: TieInfo, order: string[] = tied): string[] {
  const keys = new Map(tied.map((id) => [id, tieKeys(id, info)]));
  return [...tied].sort(
    (a, b) => compareKeys(keys.get(a)!, keys.get(b)!) || order.indexOf(a) - order.indexOf(b),
  );
}

export function pickAssignee(
  candidates: string[],
  loads: Map<string, number>,
  lastDoneBy: Map<string, ISODate>,
  preferences: Map<string, Preference> = new Map(),
  context?: TieContext,
): string | null {
  if (candidates.length === 0) return null;
  return rankTied(
    tiedByLoad(candidates, loads),
    { loads, lastDoneBy, preferences, context },
    candidates,
  )[0];
}

/** Puntos mostrados: round(carga / 10). */
export function loadPoints(load: number): number {
  return Math.round(load / 10);
}
