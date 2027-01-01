import { and, eq, isNull, or } from 'drizzle-orm';

import { addDays, type ISODate } from '@/domain/dates';
import { firstDayOffsets } from '@/domain/firstDays';

import { completions, tasks } from './schema';
import type { Db } from './types';

/**
 * Al acabar el alta (0.108, tablero 54, RV1 A): reparte el primer día de las tareas que aún no se
 * han hecho nunca, para que el primer día no toque todo. No toca las encadenadas (van detrás de
 * otra), las de días concretos, las de temporada, las puntuales ni las fijadas a mano.
 */
export function spreadFirstDays(db: Db, today: ISODate, now: Date): number {
  const done = new Set(
    db
      .select({ taskId: completions.taskId })
      .from(completions)
      .where(isNull(completions.deletedAt))
      .all()
      .map((c) => c.taskId),
  );
  const list = db
    .select({
      id: tasks.id,
      frequencyDays: tasks.frequencyDays,
      minutes: tasks.estMinutes,
    })
    .from(tasks)
    .where(
      and(
        isNull(tasks.deletedAt),
        or(isNull(tasks.oneOff), eq(tasks.oneOff, false)),
        isNull(tasks.afterTaskId),
        isNull(tasks.recurrence),
        isNull(tasks.season),
        isNull(tasks.pinnedDate),
        isNull(tasks.postponedUntil),
      ),
    )
    .all()
    .filter((t) => !done.has(t.id));
  const offsets = firstDayOffsets(list);
  const iso = now.toISOString();
  let moved = 0;
  db.transaction((tx) => {
    for (const [id, offset] of offsets) {
      if (offset === 0) continue;
      tx.update(tasks)
        .set({ startDate: addDays(today, offset), updatedAt: iso })
        .where(eq(tasks.id, id))
        .run();
      moved++;
    }
  });
  return moved;
}
