import { eq } from 'drizzle-orm';

import type { ISODate } from '@/domain/dates';

import { tasks } from './schema';
import { reassignTask, setAssignee } from './sharing';
import type { Db } from './types';

/** Quién la hará esa vez: una persona o quien toque por rotación. */
export type PlanWho = { kind: 'member'; memberId: string } | { kind: 'rotation' };

export type PlanInput = {
  date: ISODate;
  /** Hora (minutos desde las 00:00) o null para «a lo largo del día». */
  minutes: number | null;
  who?: PlanWho;
  today: ISODate;
  now: Date;
};

/**
 * Fija la próxima vez de una tarea en un día (y hora) concretos (espec. HU12.2).
 * Manda sobre la frecuencia y los aplazamientos hasta que se haga; su aviso pasa a esa hora.
 */
export function planTask(db: Db, taskId: string, input: PlanInput) {
  if (input.date < input.today) throw new RangeError('Solo se puede planificar desde hoy');
  if (input.minutes !== null && !(input.minutes >= 0 && input.minutes < 24 * 60)) {
    throw new RangeError('Hora no válida');
  }
  db.update(tasks)
    .set({
      pinnedDate: input.date,
      pinnedMinutes: input.minutes,
      postponedUntil: null,
      updatedAt: input.now.toISOString(),
    })
    .where(eq(tasks.id, taskId))
    .run();
  if (input.who?.kind === 'member') setAssignee(db, taskId, input.who.memberId, input.now);
  else if (input.who?.kind === 'rotation') reassignTask(db, taskId, input.today, input.now);
}

/** Quita la planificación: vuelve a tocar según su frecuencia. */
export function unplanTask(db: Db, taskId: string, now: Date) {
  db.update(tasks)
    .set({ pinnedDate: null, pinnedMinutes: null, updatedAt: now.toISOString() })
    .where(eq(tasks.id, taskId))
    .run();
}

/** Cómo estaba una tarea antes de fijarla con «Visitas en casa», para deshacerlo. */
export type PinBackup = {
  taskId: string;
  pinnedDate: ISODate | null;
  pinnedMinutes: number | null;
  postponedUntil: ISODate | null;
};

/**
 * «Visitas en casa» (0.63): fija de una vez cada tarea del plan en su día, sin cambiar a quién
 * le toca. Devuelve cómo estaban, para «Deshacer».
 */
export function pinPlan(
  db: Db,
  items: { taskId: string; date: ISODate }[],
  today: ISODate,
  now: Date,
): PinBackup[] {
  const backup: PinBackup[] = [];
  db.transaction((tx) => {
    for (const item of items) {
      const row = tx.select().from(tasks).where(eq(tasks.id, item.taskId)).get();
      if (!row) continue;
      backup.push({
        taskId: row.id,
        pinnedDate: row.pinnedDate,
        pinnedMinutes: row.pinnedMinutes,
        postponedUntil: row.postponedUntil,
      });
      planTask(tx as unknown as Db, item.taskId, { date: item.date, minutes: null, today, now });
    }
  });
  return backup;
}

/** Deshace `pinPlan`: cada tarea vuelve a como estaba. */
export function restorePins(db: Db, backup: PinBackup[], now: Date) {
  db.transaction((tx) => {
    for (const b of backup) {
      tx.update(tasks)
        .set({
          pinnedDate: b.pinnedDate,
          pinnedMinutes: b.pinnedMinutes,
          postponedUntil: b.postponedUntil,
          updatedAt: now.toISOString(),
        })
        .where(eq(tasks.id, b.taskId))
        .run();
    }
  });
}
