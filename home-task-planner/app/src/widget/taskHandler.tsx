import * as Notifications from 'expo-notifications';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';

import { db } from '@/db/client';
import { doneOnQuery } from '@/db/queries';
import { completeTask, getMe, undoCompletion } from '@/db/repo';
import { widgetData } from '@/db/widgetData';
import { toISODate } from '@/domain/dates';
import { log } from '@/lib/log';
import { syncNow } from '@/sync/manager';

import { renderFor } from './render';
import { ACTION_DONE, ACTION_UNDO } from './TodayWidget';

const SYNC_WAIT_MS = 10_000;

/** Marca la tarea como hecha por mí, salvo que ya se hiciera hoy (dos toques seguidos). */
function completeFromWidget(taskId: string, now: Date) {
  const me = getMe(db);
  if (!me) return false;
  const today = toISODate(now);
  if (
    doneOnQuery(db, today)
      .all()
      .some((c) => c.taskId === taskId)
  )
    return false;
  completeTask(db, { taskId, memberId: me.id, today, now });
  return true;
}

/**
 * Lo atiende Android sin abrir la app: al añadir el widget, cada 30 min, al
 * cambiarlo de tamaño y al pulsar «Hecha».
 */
export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  if (props.widgetAction === 'WIDGET_DELETED') return;
  const now = new Date();
  const today = toISODate(now);
  let changed = false;
  if (props.widgetAction === 'WIDGET_CLICK' && props.clickAction === ACTION_DONE) {
    const taskId = props.clickActionData?.taskId;
    if (typeof taskId === 'string') changed = completeFromWidget(taskId, now);
    // El aviso de hoy de esa tarea sobra; la app reprograma el resto al abrirse.
    if (changed)
      await Notifications.cancelScheduledNotificationAsync(`t:${taskId}:${today}`).catch(
        () => undefined,
      );
  }
  if (props.widgetAction === 'WIDGET_CLICK' && props.clickAction === ACTION_UNDO) {
    const completionId = props.clickActionData?.completionId;
    if (typeof completionId === 'string' && completionId) {
      undoCompletion(db, completionId, now);
      changed = true;
    }
  }
  if (props.widgetAction === 'WIDGET_CLICK') {
    log.info('widget', `${props.clickAction ?? 'toque'}${changed ? '' : ' (sin cambios)'}`);
  }
  props.renderWidget(
    renderFor(props.widgetInfo.widgetName, widgetData(db, today), props.widgetInfo),
  );
  if (!changed) return;
  // Se sube en cuanto se pueda; si no da tiempo, se sube al abrir la app.
  await Promise.race([
    syncNow().catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, SYNC_WAIT_MS)),
  ]);
}
