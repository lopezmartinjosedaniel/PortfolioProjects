import { onVacation, type Absence } from './absences';
import { startOfWeek } from './calendar';
import { addDays, type ISODate } from './dates';
import { dueDate } from './schedule';

/**
 * Logros del hogar (pendientes F5): siempre del hogar entero, nunca una persona frente a otra.
 *
 * Un día está «al día» si al acabarlo no quedaba ninguna tarea vencida (con fecha anterior a ese
 * día). Lo de ese mismo día puede esperar a mañana sin romper la racha. Los días de vacaciones
 * del hogar no cuentan ni rompen.
 */

export type TaskHistory = {
  id: string;
  startDate: ISODate;
  frequencyDays: number;
  oneOff: boolean;
  /** Aplazamiento y fecha fija actuales. */
  postponedUntil: ISODate | null;
  pinnedDate: ISODate | null;
  /** Registros de la tarea, del más antiguo al más nuevo. */
  completions: {
    doneOn: ISODate;
    prevPostponedUntil: ISODate | null;
    prevPinnedDate: ISODate | null;
  }[];
};

export type DayState = 'ok' | 'late' | 'off';

/** Hasta cuánto se mira hacia atrás (un año y algo). */
export const MAX_DAYS = 400;

/**
 * Estado de cada día de [from, to]. Para cada día se reconstruye cuándo tocaba cada tarea:
 * la última vez hecha hasta ese día, y el aplazamiento o la fecha fija que tenía entonces
 * (los guarda el registro siguiente al completarla; si no lo hay, son los actuales).
 */
export function dayStates(
  tasks: TaskHistory[],
  absences: Absence[],
  from: ISODate,
  to: ISODate,
): Map<ISODate, DayState> {
  const vacations = absences.filter((a) => a.memberId === null);
  const recurring = tasks.filter((t) => !t.oneOff);
  const next = new Map(recurring.map((t) => [t.id, 0]));
  const states = new Map<ISODate, DayState>();
  for (let day = from; day <= to; day = addDays(day, 1)) {
    if (onVacation(vacations, day)) {
      states.set(day, 'off');
      continue;
    }
    let late = false;
    for (const t of recurring) {
      if (t.startDate > day) continue;
      let i = next.get(t.id)!;
      while (i < t.completions.length && t.completions[i].doneOn <= day) i++;
      next.set(t.id, i);
      const after = t.completions[i];
      const due = dueDate(
        {
          frequencyDays: t.frequencyDays,
          lastDone: i > 0 ? t.completions[i - 1].doneOn : null,
          pinnedDate: after ? after.prevPinnedDate : t.pinnedDate,
          postponedUntil: after ? after.prevPostponedUntil : t.postponedUntil,
        },
        t.startDate,
        vacations,
      );
      if (due < day) {
        late = true;
        break;
      }
    }
    states.set(day, late ? 'late' : 'ok');
  }
  return states;
}

export type Runs = {
  /** Días al día seguidos hasta el último día medido. */
  current: number;
  best: number;
  total: number;
  /** Semanas (lunes a domingo) con todos sus días al día. */
  perfectWeeks: number;
  /**
   * Días de respiro (0.107, GM1 A): el primer día con vencidas de cada semana no rompe una racha
   * que ya había empezado. No cuenta como día al día.
   */
  rests?: ISODate[];
};

/**
 * Racha de cada día medido (con los días de respiro), en orden: sirve para la racha de hoy y para
 * saber qué día se llegó a cada nivel de «Al día».
 */
export function runSeries(states: Map<ISODate, DayState>): {
  series: [ISODate, number][];
  rests: ISODate[];
} {
  const days = [...states.keys()].sort();
  const usedWeeks = new Set<ISODate>();
  const rests: ISODate[] = [];
  const series: [ISODate, number][] = [];
  let run = 0;
  for (const d of days) {
    const s = states.get(d);
    if (s === 'off') continue;
    if (s === 'ok') run++;
    else {
      const week = startOfWeek(d);
      if (run > 0 && !usedWeeks.has(week)) {
        usedWeeks.add(week);
        rests.push(d);
      } else run = 0;
    }
    series.push([d, run]);
  }
  return { series, rests };
}

/** Domingo de cada semana perfecta, en orden (para saber cuándo se llegó a cada nivel). */
export function perfectWeekEnds(states: Map<ISODate, DayState>): ISODate[] {
  const out: ISODate[] = [];
  for (const d of [...states.keys()].sort()) {
    if (new Date(`${d}T12:00:00Z`).getUTCDay() !== 1) continue;
    const week = Array.from({ length: 7 }, (_, i) => states.get(addDays(d, i)));
    if (week.every((s) => s === 'ok' || s === 'off') && week.includes('ok'))
      out.push(addDays(d, 6));
  }
  return out;
}

export function runs(states: Map<ISODate, DayState>): Runs {
  const { series, rests } = runSeries(states);
  let best = 0;
  for (const [, r] of series) best = Math.max(best, r);
  const total = [...states.values()].filter((s) => s === 'ok').length;
  const current = series.length ? series[series.length - 1][1] : 0;
  return { current, best, total, perfectWeeks: perfectWeekEnds(states).length, rests };
}

/** Estado de cada día de la semana de hoy, para los puntos de la racha (0.107, LG1 A). */
export type WeekDot = 'ok' | 'late' | 'rest' | 'off' | 'today' | 'future';

export function weekDots(
  states: Map<ISODate, DayState>,
  rests: ISODate[],
  today: ISODate,
): { day: ISODate; dot: WeekDot }[] {
  const monday = startOfWeek(today);
  return Array.from({ length: 7 }, (_, i) => {
    const day = addDays(monday, i);
    if (day === today) return { day, dot: 'today' as const };
    if (day > today) return { day, dot: 'future' as const };
    if (rests.includes(day)) return { day, dot: 'rest' as const };
    return { day, dot: states.get(day) ?? 'off' };
  });
}

/** Días seguidos con alguna tarea hecha (hasta ayer, o hasta hoy si hoy ya se hizo algo). */
export function activityBest(doneDays: ISODate[]): number {
  const days = [...new Set(doneDays)].sort();
  let best = 0;
  let run = 0;
  let prev: ISODate | null = null;
  for (const d of days) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

export type Family = {
  id: string;
  title: string;
  /** Texto de un nivel: «7 días al día seguidos». */
  label: (n: number) => string;
  levels: number[];
  /** Solo tiene sentido con más de una persona en el hogar (0.107). */
  shared?: boolean;
};

export const FAMILIES: Family[] = [
  {
    id: 'aldia',
    title: 'Al día',
    label: (n) => `${n} días al día seguidos`,
    levels: [3, 7, 14, 30, 60, 100, 182, 365],
  },
  {
    id: 'semanas',
    title: 'Semanas impecables',
    label: (n) => (n === 1 ? 'Una semana sin vencidas' : `${n} semanas sin vencidas`),
    levels: [1, 4, 12, 26, 52],
  },
  {
    id: 'constancia',
    title: 'Constancia',
    label: (n) => `${n} días seguidos haciendo algo`,
    levels: [7, 30, 100, 365],
  },
  {
    id: 'tareas',
    title: 'Tareas hechas',
    label: (n) => `${n} tareas hechas`,
    levels: [50, 200, 500, 1000, 2500],
  },
  {
    id: 'horas',
    title: 'Horas cuidando la casa',
    label: (n) => `${n} horas en total`,
    levels: [10, 50, 100, 250, 500],
  },
  {
    // Limpieza a fondo (0.97, LF3 A): planes acabados.
    id: 'afondo',
    title: 'A fondo',
    label: (n) => (n === 1 ? 'Una limpieza a fondo' : `${n} limpiezas a fondo`),
    levels: [1, 2, 4, 8],
  },
  // Logros nuevos (0.107, GM5 A): premian ayudarse y cuidar de toda la casa.
  {
    id: 'mano',
    title: 'Echar una mano',
    label: (n) =>
      n === 1
        ? 'Una tarea hecha por quien no le tocaba'
        : `${n} tareas hechas por quien no le tocaba`,
    levels: [5, 25, 100, 250],
    shared: true,
  },
  {
    id: 'gracias',
    title: 'Gracias',
    label: (n) => (n === 1 ? 'Un «gracias» en el hogar' : `${n} «gracias» en el hogar`),
    levels: [5, 25, 100, 250],
    shared: true,
  },
  {
    id: 'casa',
    title: 'Toda la casa',
    label: (n) =>
      n === 1
        ? 'Una semana con algo hecho en cada habitación'
        : `${n} semanas con algo hecho en cada habitación`,
    levels: [1, 4, 12, 26],
  },
  {
    id: 'cuidar',
    title: 'Cuidar la casa',
    label: (n) => (n === 1 ? 'Una revisión de mantenimiento' : `${n} revisiones de mantenimiento`),
    levels: [1, 5, 15, 40],
  },
  {
    id: 'rutinas',
    title: 'Rutinas',
    label: (n) => (n === 1 ? 'Una rutina acabada' : `${n} rutinas acabadas`),
    levels: [5, 25, 100, 250],
  },
];

export type Totals = {
  runs: Runs;
  activityBest: number;
  completions: number;
  minutes: number;
  /** Limpiezas a fondo acabadas (0.97). */
  deepCleans?: number;
  /** 0.107 (GM5 A): tareas hechas por quien no le tocaba, «gracias», semanas con toda la casa,
   * revisiones de mantenimiento y rutinas acabadas. */
  helped?: number;
  thanks?: number;
  houseWeeks?: number;
  care?: number;
  routines?: number;
};

export function familyValue(id: string, totals: Totals): number {
  switch (id) {
    case 'aldia':
      return totals.runs.best;
    case 'semanas':
      return totals.runs.perfectWeeks;
    case 'constancia':
      return totals.activityBest;
    case 'tareas':
      return totals.completions;
    case 'horas':
      return Math.floor(totals.minutes / 60);
    case 'afondo':
      return totals.deepCleans ?? 0;
    case 'mano':
      return totals.helped ?? 0;
    case 'gracias':
      return totals.thanks ?? 0;
    case 'casa':
      return totals.houseWeeks ?? 0;
    case 'cuidar':
      return totals.care ?? 0;
    case 'rutinas':
      return totals.routines ?? 0;
    default:
      return 0;
  }
}

export type FamilyProgress = {
  family: Family;
  value: number;
  /** Último nivel conseguido (null si ninguno) y el siguiente (null si están todos). */
  reached: number | null;
  next: number | null;
};

/** Progreso de cada familia. Con una sola persona no salen las que necesitan a varias. */
export function progress(totals: Totals, shared = true): FamilyProgress[] {
  return FAMILIES.filter((f) => shared || !f.shared).map((family) => {
    const value = familyValue(family.id, totals);
    const reached = [...family.levels].reverse().find((l) => value >= l) ?? null;
    const next = family.levels.find((l) => value < l) ?? null;
    return { family, value, reached, next };
  });
}

/** Identificadores de los niveles conseguidos («aldia:7»), para saber cuáles son nuevos. */
export function unlockedIds(list: FamilyProgress[]): string[] {
  return list.flatMap((p) =>
    p.family.levels.filter((l) => p.value >= l).map((l) => `${p.family.id}:${l}`),
  );
}

export function describeId(id: string): string {
  const [fam, n] = id.split(':');
  const family = FAMILIES.find((f) => f.id === fam);
  return family ? family.label(Number(n)) : id;
}

/** Número de una insignia: 1000 → «1k», 2500 → «2,5k». */
export function shortNumber(n: number): string {
  if (n < 1000) return String(n);
  return `${String(n / 1000).replace('.', ',')}k`;
}

/** Valores simulados del modo de prueba (Ajustes › tocar 7 veces la versión), por familia. */
export type DemoValues = Record<string, number>;

export function demoTotals(v: DemoValues): Totals {
  const n = (id: string) => Math.max(0, Math.floor(v[id] ?? 0));
  return {
    runs: { current: n('aldia'), best: n('aldia'), total: n('aldia'), perfectWeeks: n('semanas') },
    activityBest: n('constancia'),
    completions: n('tareas'),
    minutes: n('horas') * 60,
    deepCleans: n('afondo'),
    helped: n('mano'),
    thanks: n('gracias'),
    houseWeeks: n('casa'),
    care: n('cuidar'),
    routines: n('rutinas'),
  };
}

export function parseDemo(value: string | null): DemoValues | null {
  if (!value) return null;
  try {
    const v = JSON.parse(value) as unknown;
    return v && typeof v === 'object' ? (v as DemoValues) : null;
  } catch {
    return null;
  }
}

/** Valores de partida del modo de prueba: los reales. */
export function demoFrom(list: FamilyProgress[]): DemoValues {
  return Object.fromEntries(list.map((p) => [p.family.id, p.value]));
}

/** «+» salta justo al siguiente nivel; «−», a quedarse a uno del nivel conseguido. */
export function stepValue(levels: number[], value: number, dir: 1 | -1): number {
  if (dir === 1) return levels.find((l) => l > value) ?? value;
  const below = [...levels].reverse().find((l) => l <= value);
  return below === undefined ? 0 : below - 1;
}

/**
 * Día en que se llegó a cada nivel (0.107, LG2 A y GM4 A) a partir de una serie (día, valor)
 * en orden: el primer día con valor ≥ nivel. null si no se llegó (o si pasó antes de lo medido).
 */
export function levelDates(levels: number[], series: [ISODate, number][]): (ISODate | null)[] {
  return levels.map((l) => series.find(([, v]) => v >= l)?.[0] ?? null);
}

/** Serie acumulada de sucesos con fecha y cantidad (p. ej. registros o minutos por día). */
export function cumulative(events: [ISODate, number][]): [ISODate, number][] {
  const sorted = [...events].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  let sum = 0;
  return sorted.map(([d, n]) => [d, (sum += n)]);
}

/** Días seguidos con algo hecho, día a día (para «Constancia»). */
export function activitySeries(doneDays: ISODate[]): [ISODate, number][] {
  const days = [...new Set(doneDays)].sort();
  const out: [ISODate, number][] = [];
  let run = 0;
  let prev: ISODate | null = null;
  for (const d of days) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    out.push([d, run]);
    prev = d;
  }
  return out;
}

/**
 * Semanas ya acabadas (lunes a domingo) con algo hecho en cada habitación que tiene tareas que
 * se repiten (GM5 A): devuelve el domingo de cada una, en orden.
 */
export function houseWeekEnds(
  records: { doneOn: ISODate; roomId: string }[],
  rooms: string[],
  today: ISODate,
): ISODate[] {
  if (rooms.length === 0) return [];
  const byWeek = new Map<ISODate, Set<string>>();
  for (const r of records) {
    const w = startOfWeek(r.doneOn);
    if (!byWeek.has(w)) byWeek.set(w, new Set());
    byWeek.get(w)!.add(r.roomId);
  }
  const thisWeek = startOfWeek(today);
  return [...byWeek.entries()]
    .filter(([w, set]) => w < thisWeek && rooms.every((room) => set.has(room)))
    .map(([w]) => addDays(w, 6))
    .sort();
}

/**
 * Rutinas acabadas (GM5 A): días en que se hicieron todas las tareas de una rutina. Devuelve un
 * día por rutina acabada, en orden.
 */
export function routineDays(
  routines: { taskIds: string[] }[],
  doneByTask: Map<string, Set<ISODate>>,
): ISODate[] {
  const out: ISODate[] = [];
  for (const r of routines) {
    if (r.taskIds.length < 2) continue;
    const [first, ...rest] = r.taskIds;
    for (const d of doneByTask.get(first) ?? []) {
      if (rest.every((t) => doneByTask.get(t)?.has(d))) out.push(d);
    }
  }
  return out.sort();
}
