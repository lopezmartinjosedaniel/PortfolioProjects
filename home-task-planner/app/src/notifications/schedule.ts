import * as Notifications from 'expo-notifications';

import { lockChannel, lockContent, type LockLevel } from '@/domain/lockScreen';
import type { PlannedReminder } from '@/domain/reminders';
import { formatClock } from '@/domain/timer';

import {
  CATEGORY_ROUTINE,
  CATEGORY_TASK,
  CATEGORY_TIMER_PAUSED,
  CATEGORY_TIMER_RUNNING,
  CHANNEL_REMINDERS,
  CHANNEL_TIMER,
  setupNotifications,
  TIMER_NOTIFICATION_ID,
  type NotificationData,
} from './setup';
import { log } from '@/lib/log';

/**
 * Sustituye los avisos programados por los del plan.
 * Se llama al abrir la app y cada vez que cambian tareas, avisos o rutinas.
 */
export async function replaceScheduledReminders(
  plan: PlannedReminder[],
  level: LockLevel = 'all',
): Promise<void> {
  await setupNotifications();
  await Notifications.cancelAllScheduledNotificationsAsync();
  const now = Date.now();
  // Una fecha ya pasada sonaría al momento: se descarta.
  const future = plan.filter((p) => p.at.getTime() > now);
  const next = future.map((p) => p.at.getTime()).sort((a, b) => a - b)[0];
  log.info(
    'avisos',
    `Programados ${future.length} avisos${next ? `; el próximo, ${new Date(next).toLocaleString('es-ES')}` : ''}`,
  );
  for (const r of future) {
    const data: NotificationData =
      r.kind === 'task'
        ? { kind: 'task', taskId: r.targetId }
        : r.kind === 'weekly'
          ? { kind: 'weekly', week: r.targetId }
          : r.kind === 'group' || r.kind === 'digest'
            ? { kind: 'today', day: r.targetId }
            : { kind: 'routine', routineId: r.targetId };
    await Notifications.scheduleNotificationAsync({
      identifier: r.id,
      content: {
        ...lockContent(level, r.kind, {
          title: r.title,
          body: r.body,
          categoryIdentifier:
            r.kind === 'task' ? CATEGORY_TASK : r.kind === 'routine' ? CATEGORY_ROUTINE : undefined,
        }),
        data,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: r.at,
        channelId: lockChannel(CHANNEL_REMINDERS, level),
      },
    });
  }
}

export async function scheduledReminderCount(): Promise<number> {
  return (await Notifications.getAllScheduledNotificationsAsync()).length;
}

/** Aviso de prueba dentro de unos segundos, para comprobar permisos y batería. */
export async function sendTestReminder(seconds = 5): Promise<void> {
  await setupNotifications();
  await Notifications.scheduleNotificationAsync({
    content: { title: 'Aviso de prueba', body: 'Así te avisará Hogarín de tus tareas.' },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
      channelId: CHANNEL_REMINDERS,
    },
  });
}

// Mostrar y ocultar la notificación del temporizador van en cola, en orden:
// si «ocultar» terminara antes que un «mostrar» anterior, la notificación quedaría colgada.
let timerQueue: Promise<void> = Promise.resolve();
function enqueue(op: () => Promise<void>): Promise<void> {
  const next = timerQueue.then(op);
  timerQueue = next.catch(() => undefined);
  return next;
}

export type TimerNotice = {
  taskTitle: string;
  paused: boolean;
  elapsedMs: number;
  startedAt: Date;
  /** Estado del temporizador al mostrarla: un botón pulsado con otro estado se ignora. */
  stamp: string;
  /** Avisos con la pantalla bloqueada (0.88). */
  level?: LockLevel;
};

/** Notificación fija mientras hay un temporizador en marcha o en pausa. */
export function showTimerNotification(input: TimerNotice): Promise<void> {
  return enqueue(() => presentTimer(input));
}

export function hideTimerNotification(): Promise<void> {
  return enqueue(() => Notifications.dismissNotificationAsync(TIMER_NOTIFICATION_ID));
}

async function presentTimer(input: TimerNotice): Promise<void> {
  await setupNotifications();
  const since = input.startedAt.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  const data: NotificationData = { kind: 'timer', stamp: input.stamp };
  const level = input.level ?? 'all';
  await Notifications.scheduleNotificationAsync({
    identifier: TIMER_NOTIFICATION_ID,
    content: {
      ...lockContent(level, input.paused ? 'timer-paused' : 'timer-running', {
        categoryIdentifier: input.paused ? CATEGORY_TIMER_PAUSED : CATEGORY_TIMER_RUNNING,
        title: input.paused
          ? `En pausa · ${input.taskTitle}`
          : `Cronometrando · ${input.taskTitle}`,
        body: input.paused
          ? `Llevas ${formatClock(input.elapsedMs)}.`
          : `Empezaste a las ${since}. Toca para ver el tiempo.`,
      }),
      data,
      sticky: true,
      autoDismiss: false,
    },
    trigger: { channelId: lockChannel(CHANNEL_TIMER, level) },
  });
}
