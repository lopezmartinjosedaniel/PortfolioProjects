/**
 * Cuentas conjuntas (0.102, lienzo 40, CC1–CC10). Una cuenta es un atajo de «¿Quién pagó?»:
 * elegirla equivale a marcar a sus titulares con su reparto (a partes iguales o por
 * porcentaje). No tiene saldo propio: cada gasto guarda lo que puso cada persona, así que
 * cambiar o borrar la cuenta no toca lo ya apuntado (CC8).
 */
import { joinNames, splitCents, type PayerPart } from './expenses';

export type JointAccount = {
  id: string;
  name: string;
  /** Titulares (2 o más), en el orden elegido. */
  memberIds: string[];
  /** Porcentaje de cada titular, en el mismo orden; null = a partes iguales. */
  percents: number[] | null;
};

const MEMBER_ID = /^[0-9A-Za-z-]{1,64}$/;
export const MAX_HOLDERS = 20;

/** «a,b,c» → ids válidos sin repetir. */
export function parseHolderIds(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return [...new Set(raw.split(',').filter((id) => MEMBER_ID.test(id)))];
}

/** «60,40» → porcentajes si hay uno por titular y suman 100; si no, null (a partes iguales). */
export function parsePercents(raw: string | null | undefined, holders: number): number[] | null {
  if (!raw) return null;
  const values = raw.split(',').map((x) => (/^\d{1,3}$/.test(x) ? Number(x) : NaN));
  if (values.length !== holders || values.some((v) => !(v >= 0 && v <= 100))) return null;
  return values.reduce((a, b) => a + b, 0) === 100 ? values : null;
}

/** Fila guardada → cuenta. */
export function toJointAccount(row: {
  id: string;
  name: string;
  memberIds: string;
  percents: string | null;
}): JointAccount {
  const memberIds = parseHolderIds(row.memberIds);
  return {
    id: row.id,
    name: row.name,
    memberIds,
    percents: parsePercents(row.percents, memberIds.length),
  };
}

/**
 * Se puede usar si le quedan al menos dos titulares en el hogar (CC9: si alguien sale y
 * queda una sola persona, la cuenta pasa a archivada; sus gastos siguen igual).
 */
export function isUsable(account: JointAccount, activeIds: Set<string>): boolean {
  return account.memberIds.filter((id) => activeIds.has(id)).length >= 2;
}

/** Reparte un importe pagado con la cuenta entre sus titulares, según su reparto. */
export function accountParts(account: JointAccount, cents: number): PayerPart[] {
  const weights = account.percents ?? account.memberIds.map(() => 1);
  const parts = splitCents(cents, weights);
  return account.memberIds.map((memberId, i) => ({ memberId, cents: parts[i] }));
}

/** Nombre propuesto: «Cuenta de Ana y Sam». */
export function defaultAccountName(names: string[]): string {
  return `Cuenta de ${joinNames(names)}`.slice(0, 60);
}

/** Texto del reparto: «A partes iguales» o «Ana 60 % · Sam 40 %». */
export function accountShareText(account: JointAccount, nameOf: (id: string) => string): string {
  if (!account.percents) return 'A partes iguales';
  return account.memberIds.map((id, i) => `${nameOf(id)} ${account.percents![i]} %`).join(' · ');
}

/**
 * Lo elegido en «¿Quién pagó?» (CC6): personas (`m:<id>`) y cuentas (`a:<id>`), cada una con
 * lo que puso. Devuelve lo que puso cada persona, uniendo a quien aparece dos veces.
 */
export type PayerPick = { key: string; cents: number };

export function resolvePicks(picks: PayerPick[], accounts: JointAccount[]): PayerPart[] {
  const byId = new Map(accounts.map((a) => [a.id, a]));
  const out = new Map<string, number>();
  const add = (memberId: string, cents: number) => {
    if (cents > 0) out.set(memberId, (out.get(memberId) ?? 0) + cents);
  };
  for (const p of picks) {
    if (p.key.startsWith('m:')) add(p.key.slice(2), p.cents);
    else if (p.key.startsWith('a:')) {
      const account = byId.get(p.key.slice(2));
      if (account)
        for (const part of accountParts(account, p.cents)) add(part.memberId, part.cents);
    }
  }
  return [...out].map(([memberId, cents]) => ({ memberId, cents }));
}

/** Reparte el importe a partes iguales entre lo elegido (PG1: lo de entrada). */
export function equalPicks(cents: number, keys: string[]): PayerPick[] {
  const parts = splitCents(
    cents,
    keys.map(() => 1),
  );
  return keys.map((key, i) => ({ key, cents: parts[i] }));
}

/** Estado de «¿Quién pagó?»: lo elegido y, al ajustar, el importe escrito para cada cosa. */
export type PayerState = { keys: string[]; amounts: Record<string, string> | null };

/** Importe escrito al ajustar: vacío = 0. Null si no se entiende. */
function amountOf(text: string | undefined): number | null {
  const clean = (text ?? '').replace(/[€\s]/g, '').replace(',', '.');
  if (clean === '') return 0;
  if (!/^\d+(\.\d{0,2})?$/.test(clean)) return null;
  return Math.round(Number.parseFloat(clean) * 100);
}

/** Suma de lo escrito al ajustar (null si algo no se entiende). */
export function adjustedSum(state: PayerState): number | null {
  if (!state.amounts) return null;
  let sum = 0;
  for (const key of state.keys) {
    const c = amountOf(state.amounts[key]);
    if (c === null) return null;
    sum += c;
  }
  return sum;
}

/**
 * Lo que se guarda: quién pagó (la primera persona, lo que ven las versiones anteriores) y lo
 * que puso cada persona si son varias. Null si falta algo o los importes no suman el total.
 */
export function payersResult(
  state: PayerState,
  cents: number | null,
  accounts: JointAccount[],
): { paidBy: string; paidSplit: string | null; parts: PayerPart[] } | null {
  if (!cents || state.keys.length === 0) return null;
  let picks: PayerPick[];
  if (state.amounts) {
    if (adjustedSum(state) !== cents) return null;
    picks = state.keys.map((key) => ({ key, cents: amountOf(state.amounts![key]) ?? 0 }));
  } else {
    picks = equalPicks(cents, state.keys);
  }
  const parts = resolvePicks(picks, accounts);
  if (parts.length === 0 || parts.reduce((a, b) => a + b.cents, 0) !== cents) return null;
  if (parts.length > MAX_HOLDERS) return null;
  const paidSplit =
    parts.length > 1 ? parts.map((p) => `${p.memberId}:${p.cents}`).join(',') : null;
  return { paidBy: parts[0].memberId, paidSplit, parts };
}

/**
 * Cómo se abre «¿Quién pagó?»: con lo guardado (si ya había varias personas, con sus importes
 * si no eran iguales); si es nuevo, con lo último que se eligió en este móvil (CC7) si sigue
 * existiendo; si no, con quien lo marca.
 */
export function initialPayerState(p: {
  payer: string;
  split: PayerPart[] | null;
  last: string[] | null;
  validKeys: Set<string>;
}): PayerState {
  if (p.split && p.split.length > 1) {
    const keys = p.split.map((x) => `m:${x.memberId}`);
    const max = Math.max(...p.split.map((x) => x.cents));
    const min = Math.min(...p.split.map((x) => x.cents));
    if (max - min <= 1) return { keys, amounts: null };
    return {
      keys,
      amounts: Object.fromEntries(
        p.split.map((x) => [`m:${x.memberId}`, (x.cents / 100).toFixed(2).replace('.', ',')]),
      ),
    };
  }
  const last = (p.last ?? []).filter((k) => p.validKeys.has(k));
  if (last.length > 0) return { keys: last, amounts: null };
  return { keys: p.payer ? [`m:${p.payer}`] : [], amounts: null };
}
