/**
 * Gastos de la compra (HU6.8): al hacer una tarea de compra se apunta lo que costó y quién lo
 * pagó. Cada mes se reparte el total a partes iguales entre las personas del hogar; el saldo de
 * cada una es lo que pagó menos su parte (positivo: le deben; negativo: debe).
 * Todo en céntimos, para no arrastrar errores de redondeo.
 */
import type { ISODate } from './dates';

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

const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

/** '2026-12' → «diciembre de 2026». */
export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return `${MONTHS[m - 1]} de ${y}`;
}

export type Purchase = { costCents: number | null; paidBy: string | null };

export type Balance = {
  memberId: string;
  /** Lo que pagó en el mes. */
  paid: number;
  /** Su parte del total. */
  share: number;
  /** paid − share: positivo, le deben; negativo, debe. */
  balance: number;
};

/**
 * Saldo del mes de cada persona. El total se reparte a partes iguales; los céntimos que no se
 * pueden repartir van, uno a uno, a las primeras personas, para que los saldos sumen 0.
 * Lo pagado por alguien que ya no está en la lista cuenta en el total pero no tiene saldo.
 */
export function monthBalances(purchases: Purchase[], memberIds: string[]): Balance[] {
  if (memberIds.length === 0) return [];
  const paid = new Map(memberIds.map((id) => [id, 0]));
  let total = 0;
  for (const p of purchases) {
    if (!p.costCents || p.costCents <= 0) continue;
    total += p.costCents;
    if (p.paidBy && paid.has(p.paidBy)) paid.set(p.paidBy, paid.get(p.paidBy)! + p.costCents);
  }
  const base = Math.floor(total / memberIds.length);
  const extra = total - base * memberIds.length;
  return memberIds.map((memberId, i) => {
    const share = base + (i < extra ? 1 : 0);
    const own = paid.get(memberId)!;
    return { memberId, paid: own, share, balance: own - share };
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
