import { and, desc, eq, gte, isNull, like } from 'drizzle-orm';

import { addDays, type ISODate } from '@/domain/dates';
import {
  MAX_COST_CENTS,
  monthBalances,
  checkSplit,
  parseShares,
  settleUp,
  type Balance,
  type Shares,
} from '@/domain/expenses';
import { newId } from '@/lib/id';
import { isShoppingTask } from '@/domain/shopping';
import { monthRange } from '@/domain/monthly';

import { getHousehold } from './repo';
import {
  completionMembers,
  completions,
  expenses,
  householdSettings,
  members,
  tasks,
} from './schema';
import type { Db } from './types';

export type PurchaseRow = {
  completionId: string;
  taskId: string;
  title: string;
  doneOn: ISODate;
  costCents: number | null;
  paidBy: string | null;
  paidSplit: string | null;
};

/** Compras hechas (tareas de compra, o con importe) de un mes 'YYYY-MM', las últimas primero. */
export function monthPurchases(db: Db, month: string): PurchaseRow[] {
  return db
    .select({
      completionId: completions.id,
      taskId: completions.taskId,
      title: tasks.title,
      doneOn: completions.doneOn,
      costCents: completions.costCents,
      paidBy: completions.paidBy,
      paidSplit: completions.paidSplit,
    })
    .from(completions)
    .innerJoin(tasks, eq(tasks.id, completions.taskId))
    .where(and(isNull(completions.deletedAt), like(completions.doneOn, `${month}-%`)))
    .orderBy(desc(completions.doneOn), desc(completions.completedAt))
    .all()
    .filter((r) => r.costCents !== null || isShoppingTask(r.title));
}

/** Personas entre las que se reparte el gasto: las del hogar, en orden de alta. */
export function expenseMembers(db: Db) {
  return db
    .select({ id: members.id, name: members.name, color: members.color })
    .from(members)
    .where(isNull(members.deletedAt))
    .orderBy(members.createdAt, members.id)
    .all();
}

export type ExpenseRow = typeof expenses.$inferSelect;

/** Gastos apuntados a mano y pagos de un mes 'YYYY-MM', los últimos primero. */
export function monthExpenses(db: Db, month: string): ExpenseRow[] {
  return db
    .select()
    .from(expenses)
    .where(and(isNull(expenses.deletedAt), like(expenses.spentOn, `${month}-%`)))
    .orderBy(desc(expenses.spentOn), desc(expenses.createdAt))
    .all();
}

/** Reparto del gasto guardado (null = a partes iguales). */
export function expenseShares(db: Db): Shares | null {
  return parseShares(db.select().from(householdSettings).get()?.expenseShares);
}

/** Guarda el reparto (null = a partes iguales). Los porcentajes deben sumar 100. */
export function setExpenseShares(db: Db, shares: Shares | null, now: Date) {
  if (shares) {
    const sum = Object.values(shares).reduce((a, b) => a + b, 0);
    if (Object.values(shares).some((v) => !(v >= 0)) || Math.abs(sum - 100) > 0.001) {
      throw new RangeError('Los porcentajes deben sumar 100');
    }
  }
  const household = getHousehold(db);
  if (!household) throw new Error('No hay hogar');
  const value = shares ? JSON.stringify(shares) : null;
  const iso = now.toISOString();
  db.insert(householdSettings)
    .values({
      id: household.id,
      householdId: household.id,
      expenseShares: value,
      createdAt: iso,
      updatedAt: iso,
    })
    .onConflictDoUpdate({
      target: householdSettings.id,
      set: { expenseShares: value, updatedAt: iso },
    })
    .run();
}

/** Saldo del mes de cada persona del hogar: compras, gastos a mano y pagos entre personas. */
export function balancesFor(db: Db, month: string): Balance[] {
  return monthBalances(
    [...monthPurchases(db, month), ...monthExpenses(db, month)],
    expenseMembers(db).map((m) => m.id),
    expenseShares(db),
  );
}

export type ExpenseInput = {
  spentOn: ISODate;
  concept: string;
  cents: number;
  paidBy: string;
  /** Varias personas pagan (0.102): «id:céntimos,…»; null o sin él = todo `paidBy`. */
  paidSplit?: string | null;
  /** Solo en pagos entre personas: quién recibe. */
  toMemberId?: string | null;
};

function checkExpense(input: ExpenseInput) {
  if (!input.concept.trim()) throw new Error('El gasto necesita un concepto');
  if (!Number.isInteger(input.cents) || input.cents <= 0 || input.cents > MAX_COST_CENTS) {
    throw new RangeError('El importe debe estar entre 0,01 y 10.000 €');
  }
  if (input.toMemberId && input.toMemberId === input.paidBy) {
    throw new Error('Un pago es de una persona a otra');
  }
  checkSplit(input.cents, input.paidBy, input.paidSplit);
}

/** Apunta un gasto del hogar (o, con `toMemberId`, un pago entre personas). */
export function addExpense(db: Db, input: ExpenseInput, now: Date): string {
  checkExpense(input);
  const household = getHousehold(db);
  if (!household) throw new Error('No hay hogar');
  const id = newId();
  const iso = now.toISOString();
  db.insert(expenses)
    .values({
      id,
      householdId: household.id,
      spentOn: input.spentOn,
      concept: input.concept.trim(),
      costCents: input.cents,
      paidBy: input.paidBy,
      paidSplit: input.toMemberId ? null : (input.paidSplit ?? null),
      toMemberId: input.toMemberId ?? null,
      createdAt: iso,
      updatedAt: iso,
    })
    .run();
  return id;
}

export function updateExpense(db: Db, id: string, input: ExpenseInput, now: Date) {
  checkExpense(input);
  db.update(expenses)
    .set({
      spentOn: input.spentOn,
      concept: input.concept.trim(),
      costCents: input.cents,
      paidBy: input.paidBy,
      paidSplit: input.toMemberId ? null : (input.paidSplit ?? null),
      toMemberId: input.toMemberId ?? null,
      updatedAt: now.toISOString(),
    })
    .where(eq(expenses.id, id))
    .run();
}

export function deleteExpense(db: Db, id: string, now: Date) {
  const iso = now.toISOString();
  db.update(expenses).set({ deletedAt: iso, updatedAt: iso }).where(eq(expenses.id, id)).run();
}

/**
 * Salda el mes: apunta los pagos que dejan los saldos a 0 (quién paga a quién). Van con fecha
 * del último día del mes, o de hoy si es el mes en curso. Devuelve cuántos pagos apuntó.
 */
export function settleMonth(db: Db, month: string, today: ISODate, now: Date): number {
  const transfers = settleUp(balancesFor(db, month));
  const end = monthRange(month).to;
  const spentOn = today < end ? today : end;
  db.transaction((tx) => {
    for (const t of transfers) {
      addExpense(
        tx as unknown as Db,
        { spentOn, concept: 'Pago para saldar', cents: t.cents, paidBy: t.from, toMemberId: t.to },
        now,
      );
    }
  });
  return transfers.length;
}

/**
 * Compras de los últimos 7 días sin importe (marcadas desde el widget, un aviso o el
 * temporizador): Hoy pide completarlas.
 */
export function purchasesWithoutCost(db: Db, today: ISODate): PurchaseRow[] {
  return db
    .select({
      completionId: completions.id,
      taskId: completions.taskId,
      title: tasks.title,
      doneOn: completions.doneOn,
      costCents: completions.costCents,
      paidBy: completions.paidBy,
      paidSplit: completions.paidSplit,
    })
    .from(completions)
    .innerJoin(tasks, eq(tasks.id, completions.taskId))
    .where(
      and(
        isNull(completions.deletedAt),
        isNull(completions.costCents),
        gte(completions.doneOn, addDays(today, -6)),
      ),
    )
    .orderBy(desc(completions.doneOn))
    .all()
    .filter((r) => isShoppingTask(r.title));
}

/** Quién pagó por defecto: la persona para la que cuenta el registro (la primera). */
export function creditedMember(db: Db, completionId: string): string | null {
  return (
    db
      .select({ memberId: completionMembers.memberId })
      .from(completionMembers)
      .where(eq(completionMembers.completionId, completionId))
      .get()?.memberId ?? null
  );
}
