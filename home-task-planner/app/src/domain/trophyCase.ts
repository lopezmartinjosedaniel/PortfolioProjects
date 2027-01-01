import type { Tier } from './challenges';
import type { ISODate } from './dates';

/**
 * Vitrina de trofeos (0.107, lienzo de UX 52.1): cuántos se han ganado de cada color. Bronce,
 * plata y oro (retos de hoy, de la semana y del mes, y el reto del hogar en oro) se cuentan en
 * este móvil desde la 0.107; el platino son los niveles de logros conseguidos, que salen de los
 * registros.
 */
export const TROPHY_CASE_KEY = 'trofeos.vitrina';

export const TIERS: Tier[] = ['bronce', 'plata', 'oro', 'platino'];

export type TrophyCase = {
  counts: Record<Tier, number>;
  /** Último día en que se ganó uno de cada color. */
  last: Partial<Record<Tier, ISODate>>;
};

const EMPTY = (): TrophyCase => ({
  counts: { bronce: 0, plata: 0, oro: 0, platino: 0 },
  last: {},
});

const isDay = (v: unknown): v is ISODate => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

export function parseTrophyCase(raw: string | null): TrophyCase {
  const out = EMPTY();
  if (!raw) return out;
  try {
    const v = JSON.parse(raw) as {
      counts?: Record<string, unknown>;
      last?: Record<string, unknown>;
    };
    for (const t of TIERS) {
      const n = v?.counts?.[t];
      if (typeof n === 'number' && Number.isInteger(n) && n >= 0) out.counts[t] = Math.min(n, 1e6);
      const d = v?.last?.[t];
      if (isDay(d)) out.last[t] = d;
    }
  } catch {
    // Un valor roto empieza de cero.
  }
  return out;
}

/** Suma trofeos nuevos (el platino no: sale de los logros). */
export function addTrophies(current: TrophyCase, tiers: Tier[], today: ISODate): TrophyCase {
  const next: TrophyCase = { counts: { ...current.counts }, last: { ...current.last } };
  for (const t of tiers) {
    if (t === 'platino') continue;
    next.counts[t] += 1;
    next.last[t] = today;
  }
  return next;
}

/** La vitrina que se enseña: con el platino de los logros y su último día. */
export function showcase(
  stored: TrophyCase,
  platinum: number,
  platinumLast: ISODate | null,
): TrophyCase {
  return {
    counts: { ...stored.counts, platino: platinum },
    last: { ...stored.last, ...(platinumLast ? { platino: platinumLast } : {}) },
  };
}
