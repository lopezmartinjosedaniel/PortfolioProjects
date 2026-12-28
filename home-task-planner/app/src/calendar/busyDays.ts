import { useEffect, useState } from 'react';

import { useLocalSetting } from '@/db/hooks';
import {
  BUSY_DAYS_KEY,
  dayLoads,
  isFull,
  type CalendarEvent,
  type DayLoad,
} from '@/domain/busyDays';
import { CALENDAR_ID_KEY, CALENDAR_NAME } from '@/domain/calendarSync';
import { addDays, type ISODate } from '@/domain/dates';
import { getLocal } from '@/db/personalRepo';
import { db } from '@/db/client';

export type BusyDays = {
  enabled: boolean;
  full: Set<ISODate>;
  loads: Map<ISODate, DayLoad>;
};

const NONE: BusyDays = { enabled: false, full: new Set(), loads: new Map() };

/**
 * Días llenos de los próximos `days` días (0.97, DL): solo con «Tener en cuenta mis citas»
 * encendido y permiso de calendario. Lee las citas de los otros calendarios del móvil (no el de
 * Hogarín) y se queda con cuántas hay cada día; no guarda nada.
 */
export function useBusyDays(today: ISODate, days = 14): BusyDays {
  const on = useLocalSetting(BUSY_DAYS_KEY) === '1';
  const [state, setState] = useState<BusyDays>(NONE);
  useEffect(() => {
    if (!on) return;
    let alive = true;
    void (async () => {
      try {
        const Calendar = await import('expo-calendar/legacy');
        if (!(await Calendar.getCalendarPermissionsAsync()).granted) return;
        const cals = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
        const own = getLocal(db, CALENDAR_ID_KEY);
        const skip = cals
          .filter((c) => c.id === own || (c.title === CALENDAR_NAME && !!c.source?.isLocalAccount))
          .map((c) => c.id);
        const ids = cals.map((c) => c.id).filter((id) => !skip.includes(id));
        if (ids.length === 0) return;
        const [y, m, d] = today.split('-').map(Number);
        const events = await Calendar.getEventsAsync(
          ids,
          new Date(y, m - 1, d),
          new Date(y, m - 1, d + days),
        );
        const loads = dayLoads(events as CalendarEvent[], today, addDays(today, days - 1), skip);
        const full = new Set([...loads].filter(([, l]) => isFull(l)).map(([day]) => day));
        if (alive) setState({ enabled: true, full, loads });
      } catch {
        // Sin calendario o sin permiso: como si estuviera apagado.
      }
    })();
    return () => {
      alive = false;
    };
  }, [on, today, days]);
  return on ? state : NONE;
}
