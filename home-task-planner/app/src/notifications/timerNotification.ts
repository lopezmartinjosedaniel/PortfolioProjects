import * as Notifications from 'expo-notifications';
import { eq } from 'drizzle-orm';

import { db } from '@/db/client';
import { getActiveTimer } from '@/db/habitsRepo';
import { tasks } from '@/db/schema';
import { applyTimerCommand, type TimerCommand } from '@/db/timerCommands';
import { getLocal } from '@/db/personalRepo';
import { LOCK_SCREEN_KEY, lockChannel, lockContent, parseLockLevel } from '@/domain/lockScreen';
import { elapsedMs, timerStamp } from '@/domain/timer';

import { hideTimerNotification, showTimerNotification } from './schedule';
import {
  CHANNEL_REMINDERS,
  setupNotifications,
  ACTION_TIMER_DONE,
  ACTION_TIMER_PAUSE,
  ACTION_TIMER_RESUME,
  ACTION_TIMER_STOP,
  type NotificationData,
} from './setup';

const COMMANDS: Record<string, TimerCommand> = {
  [ACTION_TIMER_PAUSE]: 'pause',
  [ACTION_TIMER_RESUME]: 'resume',
  [ACTION_TIMER_STOP]: 'stop',
  [ACTION_TIMER_DONE]: 'done',
};

export function isTimerAction(actionIdentifier: string): boolean {
  return actionIdentifier in COMMANDS;
}

/** Pone la notificación fija de acuerdo con el temporizador guardado (o la quita). */
export async function refreshTimerNotification(): Promise<void> {
  const timer = getActiveTimer(db);
  if (!timer) return hideTimerNotification();
  const task = db
    .select({ title: tasks.title })
    .from(tasks)
    .where(eq(tasks.id, timer.taskId))
    .get();
  return showTimerNotification({
    taskTitle: task?.title ?? 'Tarea',
    paused: timer.pausedAt !== null,
    elapsedMs: elapsedMs(timer, Date.now()),
    startedAt: new Date(timer.startedAt),
    stamp: timerStamp(timer),
    level: parseLockLevel(getLocal(db, LOCK_SCREEN_KEY)),
  });
}

/**
 * Atiende un botón de la notificación del temporizador, con la app abierta,
 * en segundo plano o cerrada. Después actualiza la notificación.
 */
export async function handleTimerAction(
  actionIdentifier: string,
  data: NotificationData | undefined,
): Promise<void> {
  const command = COMMANDS[actionIdentifier];
  if (!command) return;
  const stamp = data?.kind === 'timer' ? data.stamp : undefined;
  const timer = getActiveTimer(db);
  const title = timer
    ? db.select({ title: tasks.title }).from(tasks).where(eq(tasks.id, timer.taskId)).get()?.title
    : undefined;
  const result = applyTimerCommand(db, command, stamp, new Date());
  await refreshTimerNotification();
  // Confirmación breve, salvo en una rutina: allí la notificación fija ya muestra la siguiente.
  if (result.applied && result.command === 'done' && timer && !result.nextTaskId) {
    await setupNotifications();
    const level = parseLockLevel(getLocal(db, LOCK_SCREEN_KEY));
    await Notifications.scheduleNotificationAsync({
      content: {
        ...lockContent(level, 'timer-done', {
          title: `Hecha: ${title ?? 'tarea'}`,
          body: `Guardados ${result.minutes} min.`,
        }),
        data: { kind: 'task', taskId: timer.taskId } satisfies NotificationData,
      },
      trigger: { channelId: lockChannel(CHANNEL_REMINDERS, level) },
    });
  }
}
