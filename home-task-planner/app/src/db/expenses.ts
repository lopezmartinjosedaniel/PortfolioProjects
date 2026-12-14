import { and, desc, eq, gte, isNull, like } from 'drizzle-orm';

import { addDays, type ISODate } from '@/domain/dates';
import { monthBalances, type Balance } from '@/domain/expenses';
import { isShoppingTask } from '@/domain/shopping';

import { completionMembers, completions, members, tasks } from './schema';
import type { Db } from './types';

export type PurchaseRow = {
  completionId: string;
  taskId: string;
  title: string;
  doneOn: ISODate;
  costCents: number | null;
  paidBy: string | null;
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

/** Saldo del mes de cada persona del hogar. */
export function balancesFor(db: Db, month: string): Balance[] {
  return monthBalances(
    monthPurchases(db, month),
    expenseMembers(db).map((m) => m.id),
  );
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
