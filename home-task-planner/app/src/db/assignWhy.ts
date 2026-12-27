import { eq } from 'drizzle-orm';

import type { ISODate } from '@/domain/dates';
import { changeReason, type ChangeReason } from '@/domain/rebalance';
import { rankTied, tiedByLoad, type TieInfo } from '@/domain/rotation';

import { buildAssignWorld, FORECAST_DAYS } from './assignWorld';
import { plannedOverride } from './planOverrides';
import { tasks } from './schema';
import { availableMembers, currentLoads, lastDoneBy, preferencesFor } from './sharing';
import type { Db } from './types';

export type AssignWhy = ChangeReason | 'byHand' | 'planned' | 'turn';

/**
 * Por qué le toca una tarea a quien la tiene (0.84, lienzo de UX 23, RA7): elegida a mano,
 * en el reparto de la semana o, si la decidió el reparto, el criterio que la inclina hacia
 * esa persona. null en las fijas, las conjuntas, las de nadie o si ya no le correspondería.
 */
export function assignWhy(db: Db, taskId: string, today: ISODate): AssignWhy | null {
  const task = db.select().from(tasks).where(eq(tasks.id, taskId)).get();
  if (!task || task.deletedAt || task.mode !== 'rotating' || !task.assignedMemberId) return null;
  if (task.openToAll) return null;
  if (task.byHand) return 'byHand';
  if (plannedOverride(db, task)) return 'planned';
  const active = availableMembers(db, today).map((m) => m.id);
  const me = task.assignedMemberId;
  if (active.length < 2 || !active.includes(me)) return null;
  const world = buildAssignWorld(db, today);
  const loads = currentLoads(db, today);
  for (const [id, extra] of world.forecast(task.id)) {
    if (loads.has(id)) loads.set(id, loads.get(id)! + extra);
  }
  const tied = tiedByLoad(active, loads);
  if (!tied.includes(me)) return null;
  if (tied.length === 1) return 'load';
  const info: TieInfo = {
    loads,
    lastDoneBy: lastDoneBy(db, task.id),
    preferences: preferencesFor(db, task.title),
    context: world.context(task),
  };
  const ranked = rankTied(tied, info, active);
  if (ranked[0] !== me) return null;
  const reason = changeReason(ranked[1], me, tied, info);
  return reason === 'load' ? 'turn' : reason;
}

/** La frase para la ficha. */
export function assignWhyText(why: AssignWhy, mine: boolean): string {
  switch (why) {
    case 'byHand':
      return 'Elegida a mano: la próxima vez se reparte sola.';
    case 'planned':
      return 'Elegida en el reparto de la semana.';
    case 'load':
      return mine
        ? `Eres quien menos carga lleva (lo hecho en 14 días y lo que tienes en los próximos ${FORECAST_DAYS}).`
        : `Es quien menos carga lleva (lo hecho en 14 días y lo que tiene en los próximos ${FORECAST_DAYS}).`;
    case 'rotation':
      return 'Por turno: la otra persona la ha hecho las últimas veces.';
    case 'home':
      return mine ? 'Ese día estás en casa.' : 'Ese día está en casa.';
    case 'chain':
      return mine
        ? 'Ese día ya tienes una tarea encadenada con esta.'
        : 'Ese día ya tiene una tarea encadenada con esta.';
    case 'room':
      return mine ? 'Ese día ya estás en esa habitación.' : 'Ese día ya está en esa habitación.';
    case 'habit':
      return mine
        ? 'Sueles encargarte de esa habitación o de ese tipo de tarea.'
        : 'Suele encargarse de esa habitación o de ese tipo de tarea.';
    case 'heavy':
      return mine
        ? 'Llevas menos tareas intensas esta semana.'
        : 'Lleva menos tareas intensas esta semana.';
    case 'preference':
      return mine ? 'Te gusta esta tarea.' : 'Le gusta esta tarea.';
    default:
      return mine ? 'Vais parejos: te toca por turno.' : 'Vais parejos: le toca por turno.';
  }
}
