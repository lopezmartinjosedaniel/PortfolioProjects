import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';

import type { NotificationData } from './setup';
import { handleTimerAction, isTimerAction } from './timerNotification';

/**
 * Tarea que Android ejecuta al pulsar un botón de notificación con la app en segundo plano
 * o cerrada (sin abrirla). Se define al cargar el bundle, antes que cualquier pantalla.
 */
export const NOTIFICATION_ACTION_TASK = 'hogarin-acciones-notificacion';

type RawResponse = {
  actionIdentifier?: string;
  notification?: {
    request?: { content?: { data?: unknown; dataString?: string } };
  };
};

/** Los datos llegan como objeto o como texto JSON según cómo se serialice la notificación. */
function readData(response: RawResponse): NotificationData | undefined {
  const content = response.notification?.request?.content;
  if (content?.data && typeof content.data === 'object') return content.data as NotificationData;
  if (content?.dataString) {
    try {
      return JSON.parse(content.dataString) as NotificationData;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

TaskManager.defineTask<Notifications.NotificationTaskPayload>(
  NOTIFICATION_ACTION_TASK,
  async ({ data, error }) => {
    if (error || !data || !('actionIdentifier' in data)) return;
    const response = data as unknown as RawResponse;
    const action = response.actionIdentifier ?? '';
    if (!isTimerAction(action)) return;
    try {
      await handleTimerAction(action, readData(response));
    } catch (e) {
      console.warn('[avisos] acción del temporizador', e);
    }
  },
);

Notifications.registerTaskAsync(NOTIFICATION_ACTION_TASK).catch((e) =>
  console.warn('[avisos] no se pudo registrar la tarea en segundo plano', e),
);
