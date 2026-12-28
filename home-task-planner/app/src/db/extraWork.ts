import { and, desc, eq, gte, isNull, lte } from 'drizzle-orm';

import type { ISODate } from '@/domain/dates';
import { extraProblem, type ExtraInput } from '@/domain/extraWork';
import type { LoadRecord } from '@/domain/rotation';
import { newId } from '@/lib/id';

import { getHousehold } from './repo';
import { extraWork } from './schema';
import type { Db } from './types';

/** Lo que no se ve (0.99, QE1): lo hecho que no era una tarea. Se sincroniza. */

export type ExtraRow = typeof extraWork.$inferSelect;

/** Apunta algo hecho. Devuelve su id. Lanza un error con el motivo si no vale. */
export function addExtraWork(
  db: Db,
  input: ExtraInput & { memberId: string; doneOn: ISODate },
  now: Date,
): string {
  const problem = extraProblem(input);
  if (problem) throw new Error(problem);
  const household = getHousehold(db);
  if (!household) throw new Error('No hay hogar');
  const id = newId();
  const iso = now.toISOString();
  db.insert(extraWork)
    .values({
      id,
      householdId: household.id,
      memberId: input.memberId,
      title: input.title.trim(),
      minutes: input.minutes,
      category: input.kind,
      doneOn: input.doneOn,
      createdAt: iso,
      updatedAt: iso,
    })
    .run();
  return id;
}

/** Lo quita (se sincroniza como borrado). */
export function deleteExtraWork(db: Db, id: string, now: Date) {
  const iso = now.toISOString();
  db.update(extraWork).set({ deletedAt: iso, updatedAt: iso }).where(eq(extraWork.id, id)).run();
}

/** Deshace un borrado (el «Deshacer» del aviso). */
export function restoreExtraWork(db: Db, id: string, now: Date) {
  db.update(extraWork)
    .set({ deletedAt: null, updatedAt: now.toISOString() })
    .where(eq(extraWork.id, id))
    .run();
}

/** Lo apuntado entre dos días (incluidos), lo más nuevo primero. */
export function listExtraWork(db: Db, from: ISODate, to: ISODate): ExtraRow[] {
  return db
    .select()
    .from(extraWork)
    .where(and(isNull(extraWork.deletedAt), gte(extraWork.doneOn, from), lte(extraWork.doneOn, to)))
    .orderBy(desc(extraWork.doneOn), desc(extraWork.createdAt))
    .all();
}

/** Para la carga del reparto: cada registro como lo hecho de una tarea sin intensidad. */
export function extraLoadRecords(db: Db, from: ISODate): LoadRecord[] {
  return db
    .select()
    .from(extraWork)
    .where(and(isNull(extraWork.deletedAt), gte(extraWork.doneOn, from)))
    .all()
    .map((r) => ({ doneOn: r.doneOn, minutes: r.minutes, intensity: 1, memberIds: [r.memberId] }));
}
