import { eq } from 'drizzle-orm';

import type { ISODate } from '@/domain/dates';
import { changeReason, type ChangeReason } from '@/domain/rebalance';
import { rankTied, tiedByLoad, type TieInfo } from '@/domain/rotation';

import { buildAssignWorld, FORECAST_DAYS, routineOwners } from './assignWorld';
import { plannedOverride } from './planOverrides';
import { tasks } from './schema';
import { availableMembers, decisionLoads, lastDoneBy, preferencesFor } from './sharing';
import type { Db } from './types';

export type AssignWhy = ChangeReason | 'byHand' | 'planned' | 'turn' | 'routine';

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
  if (routineOwners(db).get(task.id) === task.assignedMemberId) return 'routine';
  const active = availableMembers(db, today).map((m) => m.id);
  const me = task.assignedMemberId;
  if (active.length < 2 || !active.includes(me)) return null;
  const world = buildAssignWorld(db, today);
  const loads = decisionLoads(db, today, world, task.id);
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
        ? `Eres quien menos carga lleva (lo hecho en 7 días y lo que tienes en los próximos ${FORECAST_DAYS}).`
        : `Es quien menos carga lleva (lo hecho en 7 días y lo que tiene en los próximos ${FORECAST_DAYS}).`;
    case 'rotation':
      return 'Por turno: la otra persona la ha hecho las últimas veces.';
    case 'home':
      return mine ? 'Ese día estás en casa.' : 'Ese día está en casa.';
    case 'busyDay':
      return mine
        ? 'Ese día tienes menos tareas que la otra persona.'
        : 'Ese día tiene menos tareas que la otra persona.';
    case 'routine':
      return mine ? 'Está en tu rutina.' : 'Está en su rutina.';
    case 'chain':
      return mine
        ? 'Haces la tarea que va justo antes o después de esta: se hacen seguidas.'
        : 'Hace la tarea que va justo antes o después de esta: se hacen seguidas.';
    case 'room':
      return mine ? 'Ese día ya estás en esa habitación.' : 'Ese día ya está en esa habitación.';
    case 'habit':
      return mine
        ? 'Sueles encargarte de esa habitación o de ese tipo de tarea.'
        : 'Suele encargarse de esa habitación o de ese tipo de tarea.';
    case 'heavy':
      return mine
        ? 'Llevas menos tareas intensas estos días.'
        : 'Lleva menos tareas intensas estos días.';
    case 'preference':
      return mine ? 'Te gusta esta tarea.' : 'Le gusta esta tarea.';
    default:
      return mine ? 'Vais parejos: te toca por turno.' : 'Vais parejos: le toca por turno.';
  }
}
