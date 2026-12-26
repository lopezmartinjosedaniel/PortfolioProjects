import { eq } from 'drizzle-orm';
import * as Notifications from 'expo-notifications';
import { router, useRootNavigationState } from 'expo-router';
import { useEffect, useMemo, useRef } from 'react';

import { db } from '@/db/client';
import { getActiveTimer, startTimer } from '@/db/habitsRepo';
import {
  useAbsences,
  useActiveTimer,
  useHistory,
  useLocalSetting,
  useMe,
  useMembers,
  useProfileRow,
  useReminders,
  useRoutineViews,
  useTaskViews,
} from '@/db/hooks';
import { doneOnQuery, lastDoneQuery } from '@/db/queries';
import { completeTask, getMe, postponeTask } from '@/db/repo';
import { tasks } from '@/db/schema';
import { splitByAssignee, type TaskView } from '@/db/views';
import { onVacation } from '@/domain/absences';
import { startOfWeek } from '@/domain/calendar';
import { isChainWaiting } from '@/domain/chainWarning';
import { addDays, toISODate, type ISODate } from '@/domain/dates';
import { forecastTasks } from '@/domain/forecast';
import { parseReminderMode, planReminders, type PlannedReminder } from '@/domain/reminders';
import { isShoppingTask } from '@/domain/shopping';
import { pendingToday, tileText } from '@/domain/tile';
import { setTileText } from '@/lib/androidExtras';
import { weeklyNoticeAt, weeklyNoticeText, weeklySummary } from '@/domain/weekly';
import { useToday } from '@/lib/useToday';
import { DIGEST_TIME_KEY, parseDigestMinutes, REMINDER_MODE_KEY } from '@/lib/reminderMode';
import { WEEKLY_NOTICE_KEY } from '@/lib/weeklyNotice';
import { toForecastTask } from '@/ui/calendar/model';

import { replaceScheduledReminders } from './schedule';
import {
  ACTION_DONE,
  ACTION_POSTPONE,
  ACTION_TIMER,
  setupNotifications,
  type NotificationData,
} from './setup';
import { handleTimerAction, isTimerAction, refreshTimerNotification } from './timerNotification';

const warn = (what: string) => (error: unknown) => console.warn(`[avisos] ${what}`, error);

/** Mantiene programados los avisos de los próximos días según los datos actuales. */
function useReminderSync(today: ISODate, views: TaskView[]) {
  const me = useMe();
  const reminders = useReminders();
  const routines = useRoutineViews(today, views);
  const people = useMembers();
  const shared = people.length > 1;
  const absences = useAbsences();
  const profile = useProfileRow(me?.id ?? null);
  const lastSignature = useRef<string | null>(null);
  const weeklyOff = useLocalSetting(WEEKLY_NOTICE_KEY) === 'off';
  const mode = parseReminderMode(useLocalSetting(REMINDER_MODE_KEY));
  const digestMinutes = parseDigestMinutes(useLocalSetting(DIGEST_TIME_KEY));
  // El resumen del domingo se escribe con lo apuntado hasta que la app lo programa
  // (al abrirla o al cambiar algo); lo hecho después en otro móvil se ve al tocarlo.
  // Se recalcula al cambiar de día; si ya pasó el domingo a las 19:00, al programar se descarta.
  const noticeAt = useMemo(() => weeklyNoticeAt(new Date(`${today}T00:00:00`)), [today]);
  const noticeWeek = startOfWeek(toISODate(noticeAt));
  const history = useHistory(addDays(noticeWeek, -7), addDays(noticeWeek, 6));

  const weekly = useMemo((): PlannedReminder | null => {
    if (weeklyOff || onVacation(absences, toISODate(noticeAt))) return null;
    const ids = people.map((p) => p.id);
    const nextStart = addDays(noticeWeek, 7);
    const next = forecastTasks(views.map(toForecastTask), nextStart, addDays(nextStart, 6), today, {
      absences,
      memberIds: ids,
    });
    const text = weeklyNoticeText(
      weeklySummary(history, ids, noticeWeek, next),
      new Map(people.map((p) => [p.id, p.name])),
    );
    return { id: `w:${noticeWeek}`, kind: 'weekly', targetId: noticeWeek, at: noticeAt, ...text };
  }, [weeklyOff, absences, noticeAt, noticeWeek, people, views, today, history]);

  const plan = useMemo(() => {
    if (!me) return null;
    const own = new Map(
      reminders.filter((r) => r.memberId === me.id).map((r) => [r.taskId, r.timeMinutes]),
    );
    const planned = planReminders({
      today,
      now: new Date(),
      defaultMinutes: me.defaultReminderMinutes,
      memberId: me.id,
      absences,
      routine: profile && !profile.deletedAt ? profile : null,
      mode,
      digestMinutes,
      // En un hogar compartido solo avisan las mías, las conjuntas y las aún sin nadie.
      // Las encadenadas que esperan a otra no avisan hasta que esa se hace.
      tasks: splitByAssignee(
        views.filter((v) => !v.waiting),
        shared ? me.id : null,
      ).mine.map((v) => ({
        id: v.id,
        title: v.title,
        roomName: v.roomName,
        due: v.due,
        timeMinutes: own.get(v.id) ?? null,
        minutes: v.estMinutes,
        pinnedMinutes: v.pinnedDate === v.due ? v.pinnedMinutes : null,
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
    return weekly ? [...planned, weekly] : planned;
  }, [
    me,
    reminders,
    routines,
    views,
    today,
    shared,
    absences,
    profile,
    weekly,
    mode,
    digestMinutes,
  ]);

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

/** Texto de la ficha de Ajustes rápidos (0.73): cuántas me quedan hoy. */
function useTileText(today: ISODate, views: TaskView[]) {
  const me = useMe();
  const people = useMembers();
  const text = useMemo(() => {
    if (!me) return null;
    const mine = splitByAssignee(views, people.length > 1 ? me.id : null).mine;
    return tileText(pendingToday(mine, today).length);
  }, [me, people.length, views, today]);
  useEffect(() => {
    if (text) setTileText(text);
  }, [text]);
}

/** Muestra, actualiza u oculta la notificación fija del temporizador. */
function useTimerNotification() {
  const timer = useActiveTimer();
  useEffect(() => {
    refreshTimerNotification().catch(warn('no se pudo actualizar el temporizador'));
  }, [timer]);
}

/** Acciones de las notificaciones: «Hecha», «Aplazar», «Temporizador», «Empezar rutina» o tocarla. */
function handleResponse(response: Notifications.NotificationResponse) {
  const data = response.notification.request.content.data as NotificationData | undefined;
  const action = response.actionIdentifier;

  // Botones del temporizador. Con la app en segundo plano también los atiende la tarea
  // en segundo plano; la huella del estado evita aplicarlos dos veces.
  if (isTimerAction(action)) {
    handleTimerAction(action, data).catch(warn('no se pudo aplicar la acción'));
    return;
  }
  if (data?.kind === 'timer') {
    // La notificación fija se queda: solo se abre el temporizador.
    router.navigate('/temporizador');
    return;
  }

  Notifications.dismissNotificationAsync(response.notification.request.identifier).catch(
    warn('no se pudo cerrar la notificación'),
  );
  if (!data) return;
  if (data.kind === 'weekly') {
    router.navigate({ pathname: '/resumen', params: { week: data.week } });
    return;
  }
  if (data.kind === 'today') {
    router.navigate('/');
    return;
  }
  if (data.kind === 'requests') {
    router.navigate('/peticiones');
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
    const task = db.select().from(tasks).where(eq(tasks.id, data.taskId)).get();
    // Una compra se marca en Hoy, que pide antes lo que costó (HU6.8).
    if (!doneToday && task && isShoppingTask(task.title)) {
      router.navigate({ pathname: '/', params: { coste: data.taskId } });
      return;
    }
    // Encadenada cuya anterior no se ha hecho (0.80): en Hoy se pregunta antes de marcarla.
    if (!doneToday && task?.afterTaskId) {
      const last = new Map(
        lastDoneQuery(db)
          .all()
          .map((r) => [r.taskId, r.lastDone]),
      );
      if (isChainWaiting(last.get(task.afterTaskId) ?? null, last.get(task.id) ?? null)) {
        router.navigate({ pathname: '/', params: { encadenada: data.taskId } });
        return;
      }
    }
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
  useTileText(today, views);
  useTimerNotification();
  useNotificationResponses();
  return null;
}
