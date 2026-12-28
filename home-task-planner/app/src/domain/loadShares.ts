import { parseShares, type Shares } from './expenses';

/**
 * Cómo repartimos (0.99, lienzo de UX 34, QE3 A y QE4 B): a partes iguales (de entrada) o con un
 * porcentaje acordado por persona, de 10 en 10. El reparto automático, el ajuste diario,
 * «Recalcular reparto» y el reparto de la semana comparan la carga de cada persona dividida por
 * su peso (su porcentaje ÷ el porcentaje medio): con 40/60, quien tiene el 60 % recibe hasta
 * que su carga es 1,5 veces la de quien tiene el 40 %. Lo puede cambiar cualquiera del hogar;
 * se avisa al resto. Sin base de datos.
 */

export const SHARE_STEP = 10;
export const SHARE_MIN = 10;
export const SHARE_MAX = 90;

export { parseShares as parseLoadShares };
export type LoadShares = Shares;

/**
 * Porcentaje de cada persona (suman 100). Sin acuerdo, a partes iguales. Quien no está en el
 * acuerdo (entró después) cuenta como la media de los demás hasta que se cambie.
 */
export function sharePercents(memberIds: string[], shares: LoadShares | null): Map<string, number> {
  const n = memberIds.length;
  if (n === 0) return new Map();
  const known = memberIds.filter((id) => (shares?.[id] ?? 0) > 0);
  if (!shares || known.length === 0) return new Map(memberIds.map((id) => [id, 100 / n]));
  const mean = known.reduce((s, id) => s + shares[id], 0) / known.length;
  const raw = memberIds.map((id) => ((shares[id] ?? 0) > 0 ? shares[id] : mean));
  const sum = raw.reduce((s, v) => s + v, 0);
  return new Map(memberIds.map((id, i) => [id, (raw[i] / sum) * 100]));
}

/** Si hay un acuerdo distinto de a partes iguales entre estas personas. */
export function isAgreed(memberIds: string[], shares: LoadShares | null): boolean {
  if (memberIds.length < 2 || !shares) return false;
  const pct = sharePercents(memberIds, shares);
  const even = 100 / memberIds.length;
  return [...pct.values()].some((v) => Math.abs(v - even) > 0.5);
}

/** Peso de cada persona en el reparto: su porcentaje ÷ el medio (1 = a partes iguales). */
export function shareWeights(memberIds: string[], shares: LoadShares | null): Map<string, number> {
  const pct = sharePercents(memberIds, shares);
  const even = 100 / Math.max(1, memberIds.length);
  return new Map(memberIds.map((id) => [id, Math.max(0.05, (pct.get(id) ?? even) / even)]));
}

/** Carga comparable: la de cada persona dividida por su peso (sin peso, igual). */
export function weighLoads(
  loads: Map<string, number>,
  weights: Map<string, number> | null | undefined,
): Map<string, number> {
  if (!weights) return new Map(loads);
  return new Map([...loads].map(([id, load]) => [id, load / (weights.get(id) ?? 1)]));
}

/** Porcentajes redondeados al paso, que suman 100 (para la pantalla). */
export function roundedPercents(
  memberIds: string[],
  shares: LoadShares | null,
): Map<string, number> {
  const pct = sharePercents(memberIds, shares);
  const out = new Map(
    memberIds.map((id) => [id, Math.round((pct.get(id) ?? 0) / SHARE_STEP) * SHARE_STEP]),
  );
  // Lo que falte o sobre por el redondeo, a quien más tiene.
  const diff = 100 - [...out.values()].reduce((s, v) => s + v, 0);
  if (diff !== 0 && memberIds.length > 0) {
    const top = [...memberIds].sort((a, b) => out.get(b)! - out.get(a)!)[0];
    out.set(top, out.get(top)! + diff);
  }
  return out;
}

/**
 * Sube o baja el porcentaje de una persona un paso; lo que gana o pierde se lo quita o da a
 * otra (la que más tiene al subir, la que menos al bajar), sin salir de 10–90. Siempre suman 100.
 * Devuelve null si no se puede (ya en el límite o nadie con margen).
 */
export function stepShare(
  memberIds: string[],
  current: Map<string, number>,
  id: string,
  delta: 1 | -1,
): Map<string, number> | null {
  const mine = current.get(id);
  if (mine === undefined || memberIds.length < 2) return null;
  const next = mine + delta * SHARE_STEP;
  if (next < SHARE_MIN || next > SHARE_MAX) return null;
  const others = memberIds
    .filter((o) => o !== id)
    .filter((o) => {
      const v = (current.get(o) ?? 0) - delta * SHARE_STEP;
      return v >= SHARE_MIN && v <= SHARE_MAX;
    })
    .sort((a, b) => (current.get(b)! - current.get(a)!) * delta);
  if (others.length === 0) return null;
  const out = new Map(current);
  out.set(id, next);
  out.set(others[0], current.get(others[0])! - delta * SHARE_STEP);
  return out;
}

/** JSON que se guarda; null si es a partes iguales. */
export function serializeShares(memberIds: string[], pct: Map<string, number>): string | null {
  const even = 100 / Math.max(1, memberIds.length);
  if (memberIds.every((id) => Math.abs((pct.get(id) ?? even) - even) <= 0.5)) return null;
  const out: Record<string, number> = {};
  for (const id of memberIds) out[id] = Math.round(pct.get(id) ?? even);
  return JSON.stringify(out);
}

/** «A partes iguales» o «40 / 60» (en el orden de las personas). */
export function sharesLabel(memberIds: string[], shares: LoadShares | null): string {
  if (!isAgreed(memberIds, shares)) return 'A partes iguales';
  const pct = roundedPercents(memberIds, shares);
  return memberIds.map((id) => pct.get(id)).join(' / ');
}
