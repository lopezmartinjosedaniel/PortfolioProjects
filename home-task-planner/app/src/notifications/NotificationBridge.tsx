import * as Notifications from 'expo-notifications';
import { router, useRootNavigationState } from 'expo-router';
import { useEffect, useMemo, useRef } from 'react';

import { db } from '@/db/client';
import { getActiveTimer, startTimer } from '@/db/habitsRepo';
import { useActiveTimer, useMe, useReminders, useRoutineViews, useTaskViews } from '@/db/hooks';
import { doneOnQuery } from '@/db/queries';
import { completeTask, getMe, postponeTask } from '@/db/repo';
import type { TaskView } from '@/db/views';
import { addDays, toISODate, type ISODate } from '@/domain/dates';
import { planReminders } from '@/domain/reminders';
import { elapsedMs } from '@/domain/timer';
import { useToday } from '@/lib/useToday';

import {
  hideTimerNotification,
  replaceScheduledReminders,
  showTimerNotification,
} from './schedule';
import {
  ACTION_DONE,
  ACTION_POSTPONE,
  ACTION_TIMER,
  setupNotifications,
  type NotificationData,
} from './setup';

const warn = (what: string) => (error: unknown) => console.warn(`[avisos] ${what}`, error);

/** Mantiene programados los avisos de los próximos días según los datos actuales. */
function useReminderSync(today: ISODate, views: TaskView[]) {
  const me = useMe();
  const reminders = useReminders();
  const routines = useRoutineViews(today, views);
  const lastSignature = useRef<string | null>(null);

  const plan = useMemo(() => {
    if (!me) return null;
    const own = new Map(
      reminders.filter((r) => r.memberId === me.id).map((r) => [r.taskId, r.timeMinutes]),
    );
    return planReminders({
      today,
      now: new Date(),
      defaultMinutes: me.defaultReminderMinutes,
      tasks: views.map((v) => ({
        id: v.id,
        title: v.title,
        roomName: v.roomName,
        due: v.due,
        timeMinutes: own.get(v.id) ?? null,
      })),
      routines: routines
        .filter((r) => r.ownerMemberId === null || r.ownerMemberId === me.id)
        .map((r) => ({
          id: r.id,
          name: r.name,
          timeMinutes: r.timeMinutes,
          daysMask: r.daysMask,
          enabled: r.enabled,
          taskIds: r.tasks.map((t) => t.id),
        })),
    });
  }, [me, reminders, routines, views, today]);

  useEffect(() => {
    if (!plan) return;
    const signature = JSON.stringify(plan.map((p) => [p.id, p.at.getTime(), p.title, p.body]));
    if (signature === lastSignature.current) return;
    const handle = setTimeout(() => {
      lastSignature.current = signature;
      replaceScheduledReminders(plan).catch(warn('no se pudieron programar'));
    }, 800);
    return () => clearTimeout(handle);
  }, [plan]);
}

/** Muestra u oculta la notificación fija del temporizador. */
function useTimerNotification(views: TaskView[]) {
  const timer = useActiveTimer();
  const title = timer ? views.find((v) => v.id === timer.taskId)?.title : undefined;

  useEffect(() => {
    if (!timer) {
      hideTimerNotification().catch(warn('no se pudo ocultar el temporizador'));
      return;
    }
    if (!title) return;
    showTimerNotification({
      taskTitle: title,
      paused: timer.pausedAt !== null,
      elapsedMs: elapsedMs(timer, Date.now()),
      startedAt: new Date(timer.startedAt),
    }).catch(warn('no se pudo mostrar el temporizador'));
  }, [timer, title]);
}

/** Acciones de las notificaciones: «Hecha», «Aplazar», «Temporizador», «Empezar rutina» o tocarla. */
function handleResponse(response: Notifications.NotificationResponse) {
  const data = response.notification.request.content.data as NotificationData | undefined;
  const action = response.actionIdentifier;
  Notifications.dismissNotificationAsync(response.notification.request.identifier).catch(
    warn('no se pudo cerrar la notificación'),
  );
  if (!data) return;

  if (data.kind === 'timer') {
    router.navigate('/temporizador');
    return;
  }
  if (data.kind === 'routine') {
    router.navigate({ pathname: '/rutina/recorrer', params: { id: data.routineId } });
    return;
  }

  const me = getMe(db);
  const now = new Date();
  const today = toISODate(now);
  if (!me) return;
  if (action === ACTION_DONE) {
    const doneToday = doneOnQuery(db, today)
      .all()
      .some((c) => c.taskId === data.taskId);
    if (!doneToday) completeTask(db, { taskId: data.taskId, memberId: me.id, today, now });
    router.navigate('/');
  } else if (action === ACTION_POSTPONE) {
    postponeTask(db, data.taskId, addDays(today, 1), now);
    router.navigate('/');
  } else if (action === ACTION_TIMER) {
    if (!getActiveTimer(db)) startTimer(db, { memberId: me.id, taskId: data.taskId, now });
    router.navigate('/temporizador');
  } else {
    router.navigate({ pathname: '/tarea/[id]', params: { id: data.taskId } });
  }
}

function useNotificationResponses() {
  const response = Notifications.useLastNotificationResponse();
  const navigationReady = useRootNavigationState()?.key !== undefined;
  const handled = useRef(new Set<string>());

  useEffect(() => {
    if (!response || !navigationReady) return;
    const key = `${response.notification.request.identifier}|${response.actionIdentifier}|${response.notification.date}`;
    if (handled.current.has(key)) return;
    handled.current.add(key);
    try {
      handleResponse(response);
    } catch (error) {
      warn('no se pudo atender la notificación')(error);
    }
    Notifications.clearLastNotificationResponse();
  }, [response, navigationReady]);
}

/** Conecta la base de datos con las notificaciones de Android. Sin interfaz propia. */
export function NotificationBridge() {
  useEffect(() => {
    setupNotifications().catch(warn('no se pudieron preparar'));
  }, []);
  const today = useToday();
  const { views } = useTaskViews(today);
  useReminderSync(today, views);
  useTimerNotification(views);
  useNotificationResponses();
  return null;
}
