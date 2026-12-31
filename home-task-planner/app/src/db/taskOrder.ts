import { eq } from 'drizzle-orm';

import {
  activePairs,
  orderPairs,
  pairKey,
  parseTaskOrder,
  taskOrderValue,
  type OrderPair,
  type OrderTask,
  type TaskOrderSettings,
} from '@/domain/logicalOrder';

import { getHousehold } from './repo';
import { householdSettings } from './schema';
import type { Db } from './types';
import { tasksQuery } from './queries';

/**
 * Orden lógico de las tareas (0.105, lienzo de UX 49.1): lo guardado para el hogar en
 * household_settings.task_order. Lo puede cambiar cualquiera del hogar, como «Cómo repartimos».
 */

export function taskOrderSettings(db: Db): TaskOrderSettings {
  const household = getHousehold(db);
  if (!household) return parseTaskOrder(null);
  const row = db
    .select({ taskOrder: householdSettings.taskOrder })
    .from(householdSettings)
    .where(eq(householdSettings.householdId, household.id))
    .get();
  return parseTaskOrder(row?.taskOrder ?? null);
}

function save(db: Db, settings: TaskOrderSettings, now: Date) {
  const household = getHousehold(db);
  if (!household) throw new Error('No hay hogar');
  const taskOrder = taskOrderValue(settings);
  const iso = now.toISOString();
  db.insert(householdSettings)
    .values({
      id: household.id,
      householdId: household.id,
      taskOrder,
      createdAt: iso,
      updatedAt: iso,
    })
    .onConflictDoUpdate({ target: householdSettings.id, set: { taskOrder, updatedAt: iso } })
    .run();
}

/** Las tareas vivas, como las necesita el orden lógico. */
export function orderTasks(db: Db): OrderTask[] {
  return tasksQuery(db)
    .all()
    .map((t) => ({
      id: t.id,
      title: t.title,
      roomId: t.roomId,
      wholeHouse: !!t.wholeHouse,
      afterTaskId: t.afterTaskId,
    }));
}

/** Los órdenes que cuentan ahora mismo en el hogar. */
export function currentOrderPairs(db: Db): OrderPair[] {
  return activePairs(orderTasks(db), taskOrderSettings(db));
}

/** Los órdenes de una tarea (también los incluidos quitados), para su ficha. */
export function orderPairsOf(db: Db, taskId: string): OrderPair[] {
  return orderPairs(orderTasks(db), taskOrderSettings(db)).filter(
    (p) => p.before === taskId || p.after === taskId,
  );
}

/** Enciende o quita un orden incluido (DL2 A). */
export function setRuleOrder(db: Db, before: string, after: string, on: boolean, now: Date) {
  const s = taskOrderSettings(db);
  const key = pairKey(before, after);
  const off = s.off.filter((k) => k !== key);
  save(db, { ...s, off: on ? off : [...off, key] }, now);
}

/**
 * Añade un orden propio (DL4 A): `before` va antes que `after`. Quita el contrario si era propio;
 * a uno incluido en sentido contrario ya le gana el propio (`orderPairs`).
 */
export function addOwnOrder(db: Db, before: string, after: string, now: Date) {
  if (before === after) throw new Error('Una tarea no puede ir antes que ella misma');
  const s = taskOrderSettings(db);
  const own = s.own.filter(
    (o) =>
      !(o.before === before && o.after === after) && !(o.before === after && o.after === before),
  );
  save(db, { ...s, own: [...own, { before, after }] }, now);
}

/** Quita un orden propio. */
export function removeOwnOrder(db: Db, before: string, after: string, now: Date) {
  const s = taskOrderSettings(db);
  save(db, { ...s, own: s.own.filter((o) => !(o.before === before && o.after === after)) }, now);
}
