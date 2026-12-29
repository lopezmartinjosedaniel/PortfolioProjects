import { eq, isNull } from 'drizzle-orm';

import {
  MAX_HOLDERS,
  parseHolderIds,
  toJointAccount,
  type JointAccount,
} from '@/domain/jointAccounts';
import { newId } from '@/lib/id';

import { isAdmin } from './admin';
import { getLocal, setLocal } from './personalRepo';
import { getHousehold } from './repo';
import { jointAccounts } from './schema';
import type { Db } from './types';

/** Cuentas conjuntas del hogar (sin las borradas), por nombre. */
export function loadJointAccounts(db: Db): JointAccount[] {
  return db
    .select()
    .from(jointAccounts)
    .where(isNull(jointAccounts.deletedAt))
    .orderBy(jointAccounts.name)
    .all()
    .map(toJointAccount);
}

export type JointAccountInput = {
  name: string;
  memberIds: string[];
  /** Un porcentaje por titular, que sumen 100; null = a partes iguales. */
  percents: number[] | null;
};

function clean(input: JointAccountInput) {
  const name = input.name.trim().slice(0, 60);
  const memberIds = parseHolderIds(input.memberIds.join(','));
  if (!name) throw new Error('La cuenta necesita un nombre');
  if (memberIds.length < 2) throw new Error('Una cuenta conjunta tiene dos titulares o más');
  if (memberIds.length > MAX_HOLDERS) throw new RangeError('Como mucho, 20 titulares');
  let percents: string | null = null;
  if (input.percents) {
    const p = input.percents;
    const ok =
      p.length === memberIds.length &&
      p.every((x) => Number.isInteger(x) && x >= 0 && x <= 100) &&
      p.reduce((a, b) => a + b, 0) === 100;
    if (!ok) throw new RangeError('Los porcentajes deben ser enteros y sumar 100');
    percents = p.join(',');
  }
  return { name, memberIds: memberIds.join(','), percents };
}

export function addJointAccount(db: Db, input: JointAccountInput, now: Date): string {
  const household = getHousehold(db);
  if (!household) throw new Error('No hay hogar');
  const id = newId();
  const iso = now.toISOString();
  db.insert(jointAccounts)
    .values({ id, householdId: household.id, ...clean(input), createdAt: iso, updatedAt: iso })
    .run();
  return id;
}

export function updateJointAccount(db: Db, id: string, input: JointAccountInput, now: Date) {
  db.update(jointAccounts)
    .set({ ...clean(input), updatedAt: now.toISOString() })
    .where(eq(jointAccounts.id, id))
    .run();
}

/** Borra la cuenta; los gastos ya apuntados guardan lo que puso cada persona y no cambian. */
export function deleteJointAccount(db: Db, id: string, now: Date) {
  const iso = now.toISOString();
  db.update(jointAccounts)
    .set({ deletedAt: iso, updatedAt: iso })
    .where(eq(jointAccounts.id, id))
    .run();
}

/**
 * CC8: la crean o cambian sus titulares y quien administra el hogar (el servidor aplica la
 * misma regla). Una cuenta nueva: hay que estar entre sus titulares o administrar.
 */
export function canEditJointAccount(
  db: Db,
  meId: string | null,
  account: Pick<JointAccount, 'memberIds'> | null,
): boolean {
  if (isAdmin(db)) return true;
  return !!meId && !!account && account.memberIds.includes(meId);
}

const LAST_PAYERS = 'gastos.ultimo_pago';

/** CC7: lo último elegido en «¿Quién pagó?» en este móvil (claves `m:<id>` y `a:<id>`). */
export function lastPayerKeys(db: Db): string[] {
  return (getLocal(db, LAST_PAYERS) ?? '').split(',').filter((k) => /^[ma]:/.test(k));
}

export function rememberPayerKeys(db: Db, keys: string[]) {
  setLocal(db, LAST_PAYERS, keys.length > 0 ? keys.join(',') : null);
}
