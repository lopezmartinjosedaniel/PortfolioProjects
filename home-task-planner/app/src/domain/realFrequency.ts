import { diffDays, type ISODate } from './dates';
import { frequencyLabel } from './schedule';

/**
 * Frecuencia real (0.98, lienzo de UX 33, FR): cuando una tarea se hace de verdad con otro ritmo
 * que el puesto, se propone cambiarlo, una vez por semana en Hoy, y al aplicarlo se recalcula el
 * reparto. Igual que la duración real, pero sin cambiar nada sin preguntar.
 */

/** Hechas necesarias para fiarse (FR: al menos 4) y cuántos huecos se miran (los 6 últimos). */
export const MIN_DONE = 4;
export const LAST_GAPS = 6;
/** Diferencia mínima con lo puesto (30 %) para proponer el cambio. */
export const MIN_DRIFT = 0.3;
/** «Dejarla así»: no se vuelve a proponer hasta 4 hechas más. */
export const WAIT_AFTER_DISMISS = 4;

export const REAL_FREQ_DISMISSED_KEY = 'frecuencia.dejar';
export const REAL_FREQ_SEEN_KEY = 'frecuencia.vista';

/** Valores redondos que se proponen (no «cada 11 días»). */
const NICE = [2, 3, 4, 5, 7, 10, 14, 21, 30, 45, 60, 90, 120, 180, 365];

export function niceFrequency(days: number): number {
  return NICE.reduce((best, n) => (Math.abs(n - days) < Math.abs(best - days) ? n : best), NICE[0]);
}

/** Mediana de los últimos huecos entre días distintos en que se hizo; null si hay pocas. */
export function realInterval(doneDays: ISODate[]): number | null {
  const days = [...new Set(doneDays)].sort();
  if (days.length < MIN_DONE) return null;
  const last = days.slice(-(LAST_GAPS + 1));
  const gaps = last.slice(1).map((d, i) => diffDays(last[i], d));
  gaps.sort((a, b) => a - b);
  const mid = Math.floor(gaps.length / 2);
  return gaps.length % 2 ? gaps[mid] : Math.round((gaps[mid - 1] + gaps[mid]) / 2);
}

export type RealFreqTask = {
  id: string;
  title: string;
  frequencyDays: number;
  oneOff: boolean;
  recurrence: string | null;
  afterTaskId: string | null;
  season: string | null;
  paused: boolean;
};

export type RealFreqChange = {
  id: string;
  title: string;
  from: number;
  to: number;
  /** La mediana tal cual, para el texto «lo hacéis cada…». */
  real: number;
  doneCount: number;
};

/** «Dejarla así»: taskId → hechas que tenía entonces. */
export function parseDismissed(raw: string | null): Record<string, number> {
  try {
    const v: unknown = raw ? JSON.parse(raw) : {};
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
    const out: Record<string, number> = {};
    for (const [k, n] of Object.entries(v as Record<string, unknown>)) {
      if (typeof n === 'number' && Number.isInteger(n) && n >= 0 && k.length <= 64) out[k] = n;
    }
    return out;
  } catch {
    return {};
  }
}

/**
 * Tareas que se hacen con otro ritmo. Se dejan fuera las diarias, las de días concretos, las
 * encadenadas, las puntuales, las pausadas y las de temporada (sus huecos incluyen meses fuera).
 */
export function realFrequencyChanges(
  tasks: RealFreqTask[],
  doneDays: Map<string, ISODate[]>,
  dismissed: Record<string, number> = {},
): RealFreqChange[] {
  const out: RealFreqChange[] = [];
  for (const t of tasks) {
    if (t.oneOff || t.recurrence || t.afterTaskId || t.season || t.paused) continue;
    if (t.frequencyDays <= 1 || t.frequencyDays >= 365) continue;
    const days = doneDays.get(t.id) ?? [];
    const count = new Set(days).size;
    if (dismissed[t.id] !== undefined && count < dismissed[t.id] + WAIT_AFTER_DISMISS) continue;
    const real = realInterval(days);
    if (real === null || real < 1) continue;
    if (Math.abs(real - t.frequencyDays) / t.frequencyDays < MIN_DRIFT) continue;
    const to = niceFrequency(real);
    if (to === t.frequencyDays) continue;
    out.push({ id: t.id, title: t.title, from: t.frequencyDays, to, real, doneCount: count });
  }
  return out.sort((a, b) => a.title.localeCompare(b.title, 'es'));
}

/** «Lo hacéis cada 12 días» (ficha). */
export function realLabel(real: number): string {
  if (real === 1) return 'Lo hacéis cada día';
  if (real % 7 === 0 && real <= 56)
    return real === 7 ? 'Lo hacéis cada semana' : `Lo hacéis cada ${real / 7} semanas`;
  return `Lo hacéis cada ${real} días`;
}

/** «Cada 3 días», para el valor de la fila de la ficha (0.99.1). */
export const realValue = (real: number) => realLabel(real).replace('Lo hacéis cada', 'Cada');

/** «Semanal → Cada 2 semanas». */
export const changeLabel = (c: { from: number; to: number }) =>
  `${frequencyLabel(c.from)} → ${frequencyLabel(c.to).toLowerCase()}`;
