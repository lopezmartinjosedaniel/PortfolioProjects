import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { db } from '@/db/client';
import {
  useAbsences,
  useLocalSetting,
  useMe,
  useMembers,
  useReminders,
  useTaskViews,
} from '@/db/hooks';
import { setLocal } from '@/db/personalRepo';
import {
  CALENDAR_ENABLED_KEY,
  calendarWindow,
  planCalendarEvents,
  type CalendarTaskInfo,
} from '@/domain/calendarSync';
import { chainedAfter } from '@/domain/chains';
import { forecastTasks } from '@/domain/forecast';
import { useToday } from '@/lib/useToday';
import { toForecastTask } from '@/ui/calendar/model';

import { hasCalendarPermission, syncCalendarEvents } from './device';

/**
 * Mantiene al día las tareas en el calendario del móvil (0.81) mientras esté activado: al
 * cambiar las tareas (con una pausa corta) y al volver a la app. Si se retira el permiso, se
 * desactiva solo.
 */
export function CalendarBridge() {
  const on = useLocalSetting(CALENDAR_ENABLED_KEY) === '1';
  return on ? <CalendarSync /> : null;
}

function CalendarSync() {
  const today = useToday();
  const { views } = useTaskViews(today);
  const me = useMe();
  const people = useMembers();
  const reminders = useReminders();
  const absences = useAbsences();
  const [wake, setWake] = useState(0);

  const desired = useMemo(() => {
    if (!me) return null;
    const own = new Map(
      reminders.filter((r) => r.memberId === me.id).map((r) => [r.taskId, r.timeMinutes]),
    );
    const info = new Map<string, CalendarTaskInfo>(
      views.map((v) => [
        v.id,
        {
          title: v.title,
          roomName: v.roomName,
          timeMinutes: own.get(v.id) ?? null,
          nextTitle: chainedAfter(views, v.id)[0]?.title ?? null,
        },
      ]),
    );
    const [from, to] = calendarWindow(today);
    // Las que esperan a otra no tienen fecha hasta que la anterior se hace.
    const occurrences = forecastTasks(
      views.filter((v) => !v.waiting && !v.doneTodayId).map(toForecastTask),
      from,
      to,
      today,
      { absences, memberIds: people.map((p) => p.id) },
    );
    return planCalendarEvents({ occurrences, info, meId: me.id, shared: people.length > 1, today });
  }, [me, reminders, views, today, absences, people]);

  const signature = desired ? JSON.stringify(desired) : null;
  const last = useRef<string | null>(null);
  const running = useRef(false);

  useEffect(() => {
    if (!desired || signature === last.current) return;
    const handle = setTimeout(() => {
      if (running.current) return;
      running.current = true;
      (async () => {
        if (!(await hasCalendarPermission())) {
          setLocal(db, CALENDAR_ENABLED_KEY, null);
          return;
        }
        await syncCalendarEvents(desired);
        last.current = signature;
      })()
        .catch((e) => console.warn('[calendario] no se pudo sincronizar', String(e)))
        .finally(() => {
          running.current = false;
        });
    }, 1500);
    return () => clearTimeout(handle);
  }, [desired, signature, wake]);

  // Al volver a la app, se comprueba de nuevo (pudo borrarse algo a mano en el calendario).
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') return;
      last.current = null;
      setWake((n) => n + 1);
    });
    return () => sub.remove();
  }, []);
  return null;
}
