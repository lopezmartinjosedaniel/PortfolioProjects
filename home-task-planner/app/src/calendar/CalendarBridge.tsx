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
import { CALENDAR_ENABLED_KEY, CALENDAR_ID_KEY, CALENDAR_MAP_KEY } from '@/domain/calendarSync';
import { useToday } from '@/lib/useToday';

import { hasCalendarPermission, recordCalendarResult, syncCalendarEvents } from './device';
import { desiredCalendarEvents } from './plan';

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

  const desired = useMemo(
    () =>
      me ? desiredCalendarEvents({ today, views, meId: me.id, people, reminders, absences }) : null,
    [me, reminders, views, today, absences, people],
  );

  // Al cambiar de calendario (o quitarlo todo) se vuelve a escribir aunque las tareas sigan
  // igual (0.85.1): antes se quedaba vacío hasta el siguiente cambio.
  const target = useLocalSetting(CALENDAR_ID_KEY) ?? 'propio';
  const empty = !useLocalSetting(CALENDAR_MAP_KEY) && (desired?.length ?? 0) > 0;
  const signature = desired ? `${target}|${empty ? 'vacío' : ''}|${JSON.stringify(desired)}` : null;
  const last = useRef<string | null>(null);
  const latest = useRef<string | null>(null);
  const running = useRef(false);
  useEffect(() => {
    latest.current = signature;
  });

  useEffect(() => {
    if (!desired || signature === last.current) return;
    const handle = setTimeout(() => {
      if (running.current) return; // al acabar la vuelta en curso, se repite (abajo)
      running.current = true;
      (async () => {
        if (!(await hasCalendarPermission())) {
          setLocal(db, CALENDAR_ENABLED_KEY, null);
          return;
        }
        const count = await syncCalendarEvents(desired);
        last.current = signature;
        recordCalendarResult({ ok: true, count: desired.length });
        return count;
      })()
        .catch((e) => {
          console.warn('[calendario] no se pudo sincronizar', String(e));
          recordCalendarResult({ ok: false, error: String(e) });
        })
        .finally(() => {
          running.current = false;
          // Si algo cambió mientras se escribía, otra vuelta (antes se quedaba sin aplicar). Tras
          // un fallo no se reintenta en bucle: al volver a la app o al cambiar algo.
          if (last.current === signature && latest.current !== signature) setWake((w) => w + 1);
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
