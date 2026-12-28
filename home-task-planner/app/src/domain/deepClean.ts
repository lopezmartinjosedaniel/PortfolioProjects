import { addDays, type ISODate } from './dates';

/**
 * Limpieza a fondo (0.97, lienzo de UX 32, LF1–LF3 A): un plan de 2, 4 o 6 semanas con lo que
 * no está en el día a día (horno, juntas, cristales por fuera…). Las tareas son puntuales con
 * fecha, en los días con menos carga. Se propone en marzo y en octubre.
 */

export type DeepItem = { title: string; minutes: number };

/** Lo «a fondo» de cada tipo de habitación (los de `domain/templates.ts`). */
export const DEEP_CATALOG: Record<string, DeepItem[]> = {
  cocina: [
    { title: 'Horno a fondo', minutes: 45 },
    { title: 'Nevera por dentro', minutes: 30 },
    { title: 'Campana y filtros', minutes: 30 },
    { title: 'Armarios por dentro', minutes: 40 },
  ],
  bano: [
    { title: 'Juntas y silicona', minutes: 30 },
    { title: 'Mampara a fondo', minutes: 20 },
    { title: 'Lavar cortina y alfombrillas', minutes: 15 },
  ],
  salon: [
    { title: 'Cristales por fuera', minutes: 40 },
    { title: 'Sofá a fondo', minutes: 30 },
    { title: 'Detrás de los muebles', minutes: 30 },
  ],
  dormitorio: [
    { title: 'Aspirar y girar el colchón', minutes: 25 },
    { title: 'Armario: cambio de temporada', minutes: 60 },
    { title: 'Debajo de la cama', minutes: 20 },
  ],
  lavadero: [
    { title: 'Limpiar la lavadora por dentro', minutes: 20 },
    { title: 'Ordenar productos de limpieza', minutes: 20 },
  ],
  terraza: [
    { title: 'Baldear el suelo', minutes: 30 },
    { title: 'Limpiar barandilla y toldo', minutes: 30 },
  ],
  entrada: [{ title: 'Zapatero a fondo', minutes: 20 }],
};

export const DEEP_WEEKS = [2, 4, 6] as const;

/** Lo que guarda el hogar (household_settings.deep_clean, JSON): el plan en curso y cuántos acabados. */
export type DeepState = {
  plan: { start: ISODate; weeks: number; taskIds: string[] } | null;
  done: number;
};

export const EMPTY_DEEP: DeepState = { plan: null, done: 0 };

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Lee el estado; lo mal formado (de otra versión o de fuera) cuenta como sin plan. */
export function parseDeep(value: string | null | undefined): DeepState {
  if (!value) return EMPTY_DEEP;
  try {
    const v = JSON.parse(value) as Partial<DeepState> | null;
    const done = Number.isInteger(v?.done) && (v!.done as number) >= 0 ? (v!.done as number) : 0;
    const p = v?.plan;
    const plan =
      p &&
      typeof p.start === 'string' &&
      DAY.test(p.start) &&
      Number.isInteger(p.weeks) &&
      p.weeks >= 1 &&
      p.weeks <= 12 &&
      Array.isArray(p.taskIds) &&
      p.taskIds.length <= 80 &&
      p.taskIds.every((id) => typeof id === 'string' && id.length <= 64)
        ? { start: p.start, weeks: p.weeks, taskIds: p.taskIds }
        : null;
    return { plan, done: Math.min(done, 1000) };
  } catch {
    return EMPTY_DEEP;
  }
}

export type PlannedDeep = DeepItem & { key: string; roomId: string; date: ISODate; week: number };

/**
 * Reparte lo elegido en `weeks` semanas desde `today`: de más largo a más corto, a la semana
 * con menos minutos del plan; dentro de ella, al día con menos carga (lo previsto + lo del
 * plan). Los días bloqueados (vacaciones, días llenos) se evitan si la semana tiene otros.
 */
export function planDeep(
  items: (DeepItem & { key: string; roomId: string })[],
  weeks: number,
  today: ISODate,
  load: (day: ISODate) => number = () => 0,
  blocked: (day: ISODate) => boolean = () => false,
): PlannedDeep[] {
  const weekMinutes = Array.from({ length: weeks }, () => 0);
  const dayExtra = new Map<ISODate, number>();
  const out: PlannedDeep[] = [];
  const sorted = [...items].sort((a, b) => b.minutes - a.minutes || a.key.localeCompare(b.key));
  for (const it of sorted) {
    let week = 0;
    for (let w = 1; w < weeks; w++) if (weekMinutes[w] < weekMinutes[week]) week = w;
    const days = Array.from({ length: 7 }, (_, i) => addDays(today, week * 7 + i));
    const open = days.filter((d) => !blocked(d));
    const pool = open.length > 0 ? open : days;
    let best = pool[0];
    const cost = (d: ISODate) => load(d) + (dayExtra.get(d) ?? 0);
    for (const d of pool) if (cost(d) < cost(best)) best = d;
    dayExtra.set(best, (dayExtra.get(best) ?? 0) + it.minutes);
    weekMinutes[week] += it.minutes;
    out.push({ ...it, date: best, week: week + 1 });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.key.localeCompare(b.key));
}

/** Semana del plan en que cae `day` (1…weeks; 0 antes de empezar). */
export function planWeek(start: ISODate, weeks: number, day: ISODate): number {
  if (day < start) return 0;
  let w = 1;
  while (w < weeks && addDays(start, w * 7) <= day) w++;
  return w;
}

/** Temporada en que se propone (marzo: primavera; octubre: otoño), o null. */
export function deepSeason(today: ISODate): { id: string; label: string } | null {
  const month = Number(today.slice(5, 7));
  const year = today.slice(0, 4);
  if (month === 3) return { id: `${year}-03`, label: 'de primavera' };
  if (month === 10) return { id: `${year}-10`, label: 'de otoño' };
  return null;
}

/** Clave local con la temporada en que se dijo «Ahora no». */
export const DEEP_DISMISSED_KEY = 'afondo.ahora-no';

/** ¿Proponer el plan en Hoy? En temporada, sin plan en curso y sin «Ahora no» esta temporada. */
export function offerDeep(today: ISODate, state: DeepState, dismissed: string | null): boolean {
  const season = deepSeason(today);
  return season !== null && state.plan === null && dismissed !== season.id;
}

export const minutesLabel = (minutes: number): string =>
  minutes < 60
    ? `${minutes} min`
    : `${String(Math.round((minutes / 60) * 10) / 10).replace('.', ',')} h`;
