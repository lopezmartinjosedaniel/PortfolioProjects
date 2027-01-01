/**
 * Gastos del hogar (HU6.8): al hacer una tarea de compra se apunta lo que costó y quién lo
 * pagó. Cada mes se reparte el total a partes iguales entre las personas del hogar; el saldo de
 * cada una es lo que pagó menos su parte (positivo: le deben; negativo: debe).
 * Todo en céntimos, para no arrastrar errores de redondeo.
 */
import type { ISODate } from './dates';
import { dateNames } from './dateNames';

/** Importe máximo de una compra: 10 000 €. */
export const MAX_COST_CENTS = 1_000_000;

/** «42,50», «42.5», «42 €» → 4250. Null si no es un importe válido (mayor que 0). */
export function parseEuros(text: string): number | null {
  const clean = text.replace(/[€\s]/g, '').replace(',', '.');
  if (!/^\d+(\.\d{0,2})?$/.test(clean)) return null;
  const cents = Math.round(Number.parseFloat(clean) * 100);
  return cents > 0 && cents <= MAX_COST_CENTS ? cents : null;
}

/** 4250 → «42,50 €»; con signo, +4250 → «+42,50 €». */
export function formatEuros(cents: number, signed = false): string {
  const abs = Math.abs(cents);
  const euros = Math.floor(abs / 100);
  const rest = String(abs % 100).padStart(2, '0');
  const grouped = String(euros).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const sign = cents < 0 ? '−' : signed && cents > 0 ? '+' : '';
  return `${sign}${grouped},${rest} €`;
}

/** 'YYYY-MM' de una fecha. */
export function monthOf(date: ISODate): string {
  return date.slice(0, 7);
}

/** Mes anterior o siguiente: shiftMonth('2026-01', -1) → '2025-12'. */
export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const index = y * 12 + (m - 1) + delta;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

const MONTHS = dateNames().months;

/** '2026-12' → «diciembre de 2026». */
export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return `${MONTHS[m - 1]} de ${y}`;
}

/**
 * Un gasto (compra con coste o gasto apuntado a mano) o, con `toMemberId`, un pago de una
 * persona a otra para saldar: no suma al total, solo pasa saldo de quien paga a quien recibe.
 */
export type Purchase = {
  costCents: number | null;
  paidBy: string | null;
  /** Varias personas pagan (0.102): «id:céntimos,…»; null = todo `paidBy`. */
  paidSplit?: string | null;
  toMemberId?: string | null;
};

/** Lo que puso una persona en un gasto pagado entre varias (lienzo 40, PG1). */
export type PayerPart = { memberId: string; cents: number };

const MEMBER_ID = /^[0-9A-Za-z-]{1,64}$/;
/** Como mucho, 20 personas en un mismo pago (lo mismo que acepta el servidor). */
export const MAX_PAYERS = 20;

/** Une las partes de la misma persona y quita las de 0 céntimos, en el orden de aparición. */
function mergeParts(parts: PayerPart[]): PayerPart[] {
  const out = new Map<string, number>();
  for (const p of parts) {
    if (p.cents > 0) out.set(p.memberId, (out.get(p.memberId) ?? 0) + p.cents);
  }
  return [...out].map(([memberId, cents]) => ({ memberId, cents }));
}

/** «id:céntimos,…» → partes; null si no hay al menos dos personas o algo no se entiende. */
export function parsePaidSplit(raw: string | null | undefined): PayerPart[] | null {
  if (!raw) return null;
  const parts: PayerPart[] = [];
  for (const item of raw.split(',')) {
    const [memberId, cents, extra] = item.split(':');
    const n = Number(cents);
    if (extra !== undefined || !MEMBER_ID.test(memberId ?? '') || !/^\d{1,7}$/.test(cents ?? '')) {
      return null;
    }
    parts.push({ memberId, cents: n });
  }
  const merged = mergeParts(parts);
  return merged.length >= 2 && merged.length <= MAX_PAYERS ? merged : null;
}

/** Partes → «id:céntimos,…»; null si al final paga una sola persona. */
export function formatPaidSplit(parts: PayerPart[]): string | null {
  const merged = mergeParts(parts);
  if (merged.length < 2) return null;
  if (merged.length > MAX_PAYERS) throw new RangeError('Como mucho, 20 personas en un pago');
  return merged.map((p) => `${p.memberId}:${p.cents}`).join(',');
}

/**
 * Reparte `cents` según pesos (todos 0 = a partes iguales) sin perder céntimos: los que no
 * cuadran van a quien más decimales perdió y, a igualdad, a quien va antes.
 */
export function splitCents(cents: number, weights: number[]): number[] {
  if (weights.length === 0) return [];
  const sum = weights.reduce((a, b) => a + Math.max(0, b), 0);
  const w =
    sum > 0 ? weights.map((x) => Math.max(0, x) / sum) : weights.map(() => 1 / weights.length);
  const exact = w.map((x) => cents * x);
  const parts = exact.map(Math.floor);
  let left = cents - parts.reduce((a, b) => a + b, 0);
  const order = exact
    .map((x, i) => ({ i, frac: x - Math.floor(x) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (const { i } of order) {
    if (left <= 0) break;
    parts[i] += 1;
    left -= 1;
  }
  return parts;
}

/**
 * Quién puso cuánto en un gasto: el reparto guardado si cuadra con el importe; si no, todo
 * `paidBy` (lo de siempre, y lo que ven las versiones anteriores).
 */
export function payersOf(p: Purchase): PayerPart[] {
  if (!p.costCents || p.costCents <= 0) return [];
  const split = parsePaidSplit(p.paidSplit);
  if (split && split.reduce((a, b) => a + b.cents, 0) === p.costCents) return split;
  return p.paidBy ? [{ memberId: p.paidBy, cents: p.costCents }] : [];
}

/** El reparto entre quienes pagaron suma el importe y la primera persona es `paidBy`. */
export function checkSplit(cents: number, paidBy: string, raw: string | null | undefined) {
  if (!raw) return;
  const parts = parsePaidSplit(raw);
  if (!parts || parts.reduce((a, b) => a + b.cents, 0) !== cents || parts[0].memberId !== paidBy) {
    throw new RangeError('Lo que puso cada persona debe sumar el importe');
  }
}

/** «Ana», «Ana y Sam», «Ana, Sam y Leo». */
export function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
}

/**
 * Texto de quién pagó (PG3): «pagó Ana», «pagaron Ana y Sam a partes iguales» o «pagaron Ana
 * (25,00 €) y Sam (15,00 €)». Sin género: el verbo concuerda con el número de personas.
 */
export function payersText(parts: PayerPart[], nameOf: (id: string) => string): string {
  if (parts.length === 0) return '';
  if (parts.length === 1) return `pagó ${nameOf(parts[0].memberId)}`;
  const max = Math.max(...parts.map((p) => p.cents));
  const min = Math.min(...parts.map((p) => p.cents));
  if (max - min <= 1)
    return `pagaron ${joinNames(parts.map((p) => nameOf(p.memberId)))} a partes iguales`;
  return `pagaron ${joinNames(parts.map((p) => `${nameOf(p.memberId)} (${formatEuros(p.cents)})`))}`;
}

/** Reparto del gasto: porcentaje de cada persona; null = a partes iguales. */
export type Shares = Record<string, number>;

/** Lee el reparto guardado (JSON); null si no hay o no se entiende. */
export function parseShares(raw: string | null | undefined): Shares | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    const out: Shares = {};
    for (const [id, pct] of Object.entries(value)) {
      if (typeof pct === 'number' && Number.isFinite(pct) && pct >= 0) out[id] = pct;
    }
    return Object.keys(out).length > 0 ? out : null;
  } catch {
    return null;
  }
}

/** Porcentajes de cada persona: los guardados, o a partes iguales si no suman nada para ellas. */
export function effectiveShares(memberIds: string[], shares: Shares | null): number[] {
  const weights = memberIds.map((id) => shares?.[id] ?? 0);
  const sum = weights.reduce((a, b) => a + b, 0);
  if (!shares || sum <= 0) return memberIds.map(() => 100 / Math.max(1, memberIds.length));
  return weights.map((w) => (w * 100) / sum);
}

export type Balance = {
  memberId: string;
  /** Lo que pagó en el mes (gastos, más los pagos que hizo y menos los que recibió). */
  paid: number;
  /** Su parte del total. */
  share: number;
  /** paid − share: positivo, le deben; negativo, debe. */
  balance: number;
};

/**
 * Saldo del mes de cada persona. El total se reparte según `shares` (por defecto, a partes
 * iguales); los céntimos que no cuadran van a quien más decimales perdió, para que los saldos
 * sumen 0. Lo pagado por alguien que ya no está cuenta en el total pero no tiene saldo.
 */
export function monthBalances(
  purchases: Purchase[],
  memberIds: string[],
  shares: Shares | null = null,
): Balance[] {
  if (memberIds.length === 0) return [];
  const paid = new Map(memberIds.map((id) => [id, 0]));
  const add = (id: string | null | undefined, cents: number) => {
    if (id && paid.has(id)) paid.set(id, paid.get(id)! + cents);
  };
  let total = 0;
  for (const p of purchases) {
    if (!p.costCents || p.costCents <= 0) continue;
    if (p.toMemberId) {
      add(p.paidBy, p.costCents);
      add(p.toMemberId, -p.costCents);
      continue;
    }
    total += p.costCents;
    for (const part of payersOf(p)) add(part.memberId, part.cents);
  }
  const pct = effectiveShares(memberIds, shares);
  const exact = pct.map((x) => (total * x) / 100);
  const parts = exact.map(Math.floor);
  let left = total - parts.reduce((a, b) => a + b, 0);
  const order = exact
    .map((x, i) => ({ i, frac: x - Math.floor(x) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (const { i } of order) {
    if (left <= 0) break;
    parts[i] += 1;
    left -= 1;
  }
  return memberIds.map((memberId, i) => {
    const own = paid.get(memberId)!;
    return { memberId, paid: own, share: parts[i], balance: own - parts[i] };
  });
}

export type Transfer = { from: string; to: string; cents: number };

/** Quién paga a quién para dejar los saldos a 0, con el menor número de pagos posible (voraz). */
export function settleUp(balances: Balance[]): Transfer[] {
  const debtors = balances
    .filter((b) => b.balance < 0)
    .map((b) => ({ id: b.memberId, left: -b.balance }))
    .sort((a, b) => b.left - a.left);
  const creditors = balances
    .filter((b) => b.balance > 0)
    .map((b) => ({ id: b.memberId, left: b.balance }))
    .sort((a, b) => b.left - a.left);
  const out: Transfer[] = [];
  let d = 0;
  let c = 0;
  while (d < debtors.length && c < creditors.length) {
    const cents = Math.min(debtors[d].left, creditors[c].left);
    if (cents > 0) out.push({ from: debtors[d].id, to: creditors[c].id, cents });
    debtors[d].left -= cents;
    creditors[c].left -= cents;
    if (debtors[d].left === 0) d++;
    if (creditors[c].left === 0) c++;
  }
  return out;
}

/**
 * Lo que dice la fila «Gastos» de Hogar (0.106, lienzo de UX 51.2, MV2 A): el saldo del mes visto
 * desde quien mira («Sam te debe 12 €», «Debes 12 € a Sam»); si no le toca, el primer pago
 * pendiente entre otras personas; sin pagos pendientes, «Cuentas al día».
 */
export function balanceLine(
  transfers: Transfer[],
  meId: string | null,
  nameOf: (id: string) => string,
): string {
  const owedToMe = transfers.filter((t) => t.to === meId);
  const iOwe = transfers.filter((t) => t.from === meId);
  const sum = (ts: Transfer[]) => ts.reduce((s, t) => s + t.cents, 0);
  if (owedToMe.length === 1)
    return `${nameOf(owedToMe[0].from)} te debe ${formatEuros(owedToMe[0].cents)}`;
  if (owedToMe.length > 1) return `Te deben ${formatEuros(sum(owedToMe))}`;
  if (iOwe.length === 1) return `Debes ${formatEuros(iOwe[0].cents)} a ${nameOf(iOwe[0].to)}`;
  if (iOwe.length > 1) return `Debes ${formatEuros(sum(iOwe))}`;
  const t = transfers[0];
  return t ? `${nameOf(t.from)} debe ${formatEuros(t.cents)} a ${nameOf(t.to)}` : 'Cuentas al día';
}
