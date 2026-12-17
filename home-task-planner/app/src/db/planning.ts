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
