import { and, eq, gte, inArray, isNull, lte } from 'drizzle-orm';

import type { ISODate } from '@/domain/dates';
import { parseThanks, toggleThanks, type ThanksRecord } from '@/domain/thanks';

import { completionMembers, completions, tasks } from './schema';
import type { Db } from './types';

/** Da (o quita) las gracias por un registro (0.92, QB4). Sube con la sincronización. */
export function setThanks(db: Db, completionId: string, memberId: string, on: boolean, now: Date) {
  const row = db
    .select({ thanks: completions.thanks })
    .from(completions)
    .where(eq(completions.id, completionId))
    .get();
  if (!row) return;
  db.update(completions)
    .set({ thanks: toggleThanks(row.thanks, memberId, on), updatedAt: now.toISOString() })
    .where(eq(completions.id, completionId))
    .run();
}

/** Las gracias de los registros indicados (para las filas de «Hechas hoy»). */
export function thanksOf(db: Db, completionIds: string[]): Map<string, string[]> {
  if (completionIds.length === 0) return new Map();
  return new Map(
    db
      .select({ id: completions.id, thanks: completions.thanks })
      .from(completions)
      .where(inArray(completions.id, completionIds))
      .all()
      .map((r) => [r.id, parseThanks(r.thanks)]),
  );
}

/** Registros en que participó `memberId` entre dos días y que tienen gracias. */
export function thankedRecords(
  db: Db,
  memberId: string,
  from: ISODate,
  to: ISODate,
): ThanksRecord[] {
  return db
    .select({ id: completions.id, thanks: completions.thanks, title: tasks.title })
    .from(completions)
    .innerJoin(completionMembers, eq(completionMembers.completionId, completions.id))
    .innerJoin(tasks, eq(tasks.id, completions.taskId))
    .where(
      and(
        eq(completionMembers.memberId, memberId),
        isNull(completions.deletedAt),
        gte(completions.doneOn, from),
        lte(completions.doneOn, to),
      ),
    )
    .all()
    .filter((r) => r.thanks)
    .map((r) => ({ completionId: r.id, taskTitle: r.title, thanks: parseThanks(r.thanks) }))
    .filter((r) => r.thanks.length > 0);
}
