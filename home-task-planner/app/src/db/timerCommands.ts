import { toISODate } from '@/domain/dates';
import { elapsedMs, minutesFromMs, timerStamp } from '@/domain/timer';
import { roomOfRun, urgentTasks } from '@/domain/urgentRun';
import { tasksOfTimeRun } from '@/domain/timeBudget';

import {
  clearTimer,
  getActiveTimer,
  pauseTimer,
  resumeTimer,
  routineTaskIds,
  startTimer,
} from './habitsRepo';
import { doneOnQuery, lastDoneQuery, lastSkipQuery, roomsQuery, tasksQuery } from './queries';
import { loadAbsences } from './personalRepo';
import { completeTask } from './repo';
import type { Db } from './types';
import { buildTaskViews } from './views';

/** Tareas con su estado para `today`, leídas al momento (sin esperar a las consultas vivas). */
export function viewsOn(db: Db, today: string) {
  return buildTaskViews({
    tasks: tasksQuery(db).all(),
    rooms: roomsQuery(db).all(),
    lastDone: lastDoneQuery(db).all(),
    skips: lastSkipQuery(db).all(),
    doneToday: doneOnQuery(db, today).all(),
    today,
    absences: loadAbsences(db),
  });
}

/**
 * Siguiente tarea pendiente hoy del recorrido, después de `afterTaskId`.
 * En una rutina, por su orden; en «Hacer lo urgente», la más urgente que quede en la habitación;
 * en una tanda de «Tengo X minutos», la siguiente de la tanda sin hacer.
 */
export function nextRoutineTask(
  db: Db,
  routineId: string,
  afterTaskId: string,
  today: string,
): string | null {
  const views = viewsOn(db, today);
  const roomId = roomOfRun(routineId);
  if (roomId) return urgentTasks(views, roomId).find((v) => v.id !== afterTaskId)?.id ?? null;
  // «Tengo X minutos»: la tanda va en el id del recorrido; las próximas también cuentan.
  const batch = tasksOfTimeRun(routineId);
  if (batch) {
    const open = new Set(views.filter((v) => !v.doneTodayId).map((v) => v.id));
    return batch.slice(batch.indexOf(afterTaskId) + 1).find((id) => open.has(id)) ?? null;
  }
  const ids = routineTaskIds(db, routineId);
  const pending = new Set(views.filter((v) => !v.doneTodayId && v.due <= today).map((v) => v.id));
  return ids.slice(ids.indexOf(afterTaskId) + 1).find((id) => pending.has(id)) ?? null;
}

export type TimerCommand = 'pause' | 'resume' | 'stop' | 'done';

export type TimerCommandResult =
  | { applied: false }
  | { applied: true; command: TimerCommand; minutes?: number; nextTaskId?: string | null };

/**
 * Aplica un botón de la notificación del temporizador.
 * Solo si el temporizador sigue en el estado en que se mostró la notificación (`stamp`):
 * así una pulsación repetida, o entregada dos veces, no hace nada.
 * «Hecha» guarda los minutos medidos y marca la tarea; «Detener» descarta el tiempo.
 */
export function applyTimerCommand(
  db: Db,
  command: TimerCommand,
  stamp: string | undefined,
  now: Date,
): TimerCommandResult {
  const timer = getActiveTimer(db);
  if (!timer || !stamp || timerStamp(timer) !== stamp) return { applied: false };
  switch (command) {
    case 'pause':
      if (timer.pausedAt !== null) return { applied: false };
      pauseTimer(db, now);
      return { applied: true, command };
    case 'resume':
      if (timer.pausedAt === null) return { applied: false };
      resumeTimer(db, now);
      return { applied: true, command };
    case 'stop':
      clearTimer(db);
      return { applied: true, command };
    case 'done': {
      const minutes = minutesFromMs(elapsedMs(timer, now.getTime()));
      completeTask(db, {
        taskId: timer.taskId,
        memberId: timer.memberId,
        today: toISODate(now),
        now,
        minutes,
      });
      // En el modo rutina, el temporizador pasa a la siguiente tarea pendiente.
      const today = toISODate(now);
      const nextTaskId = timer.routineId
        ? nextRoutineTask(db, timer.routineId, timer.taskId, today)
        : null;
      if (nextTaskId && timer.routineId) {
        startTimer(db, {
          memberId: timer.memberId,
          taskId: nextTaskId,
          routineId: timer.routineId,
          now,
        });
      } else {
        clearTimer(db);
      }
      return { applied: true, command, minutes, nextTaskId };
    }
  }
}
