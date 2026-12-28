import { hasCalendarPermission, recordCalendarResult, syncCalendarEvents } from '@/calendar/device';
import { desiredCalendarEvents } from '@/calendar/plan';
import { db } from '@/db/client';
import { getLocal, setLocal } from '@/db/personalRepo';
import { CALENDAR_ENABLED_KEY } from '@/domain/calendarSync';
import { toISODate } from '@/domain/dates';
import { LOCK_SCREEN_KEY, parseLockLevel } from '@/domain/lockScreen';
import { log } from '@/lib/log';
import { buildReminderPlan } from '@/notifications/reminderPlan';
import { replaceScheduledReminders } from '@/notifications/schedule';
import { syncNow } from '@/sync/manager';
import { refreshWidget } from '@/widget/WidgetBridge';

import { loadPlanInputs } from './snapshot';

const SYNC_WAIT_MS = 20_000;

/**
 * Lo que hace la tarea en segundo plano (0.82, revisión de huecos F1): baja los cambios del
 * hogar si hay red, vuelve a programar los avisos de los próximos 7 días, pone al día el
 * calendario del móvil (si está activado) y redibuja el widget. Así los avisos no se acaban ni
 * el calendario se queda viejo aunque no se abra la app en días. Devuelve si pudo hacerlo.
 */
export async function refreshInBackground(now = new Date()): Promise<boolean> {
  // Sin red o sin servidor se sigue con lo que hay en el móvil.
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    syncNow().catch(() => undefined),
    new Promise((resolve) => {
      timer = setTimeout(resolve, SYNC_WAIT_MS);
    }),
  ]);
  clearTimeout(timer);
  const today = toISODate(now);
  const inputs = loadPlanInputs(db, today, now);
  if (!inputs) return false;

  const plan = buildReminderPlan(inputs.reminders);
  await replaceScheduledReminders(plan, parseLockLevel(getLocal(db, LOCK_SCREEN_KEY)));

  if (getLocal(db, CALENDAR_ENABLED_KEY) === '1') {
    if (await hasCalendarPermission()) {
      // Un fallo del calendario no deja sin avisos ni widget (0.85.1).
      const events = desiredCalendarEvents(inputs.calendar);
      await syncCalendarEvents(events)
        .then(() => recordCalendarResult({ ok: true, count: events.length }))
        .catch((e) => recordCalendarResult({ ok: false, error: String(e) }));
    } else {
      // Como con la app abierta: sin permiso, se desactiva.
      setLocal(db, CALENDAR_ENABLED_KEY, null);
    }
  }
  refreshWidget(today);
  log.info('segundo-plano', `Avisos (${plan.length}) y calendario al día`);
  return true;
}
