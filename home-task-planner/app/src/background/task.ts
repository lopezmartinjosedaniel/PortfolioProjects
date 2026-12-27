import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';

import { log } from '@/lib/log';

import { refreshInBackground } from './refresh';

/** Nombre de la tarea periódica (0.82). */
export const REFRESH_TASK = 'hogarin-poner-al-dia';

/** Cada 6 horas como mínimo; Android decide el momento exacto (con batería y sin ahorro). */
export const REFRESH_INTERVAL_MINUTES = 6 * 60;

TaskManager.defineTask(REFRESH_TASK, async () => {
  try {
    const ok = await refreshInBackground();
    return ok
      ? BackgroundTask.BackgroundTaskResult.Success
      : BackgroundTask.BackgroundTaskResult.Failed;
  } catch (e) {
    log.warn('segundo-plano', 'No se pudo poner al día', e);
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

/** La registra una vez (Android la recuerda entre reinicios); si ya está, no hace nada. */
export async function ensureRefreshTask(): Promise<void> {
  try {
    if (await TaskManager.isTaskRegisteredAsync(REFRESH_TASK)) return;
    await BackgroundTask.registerTaskAsync(REFRESH_TASK, {
      minimumInterval: REFRESH_INTERVAL_MINUTES,
    });
  } catch (e) {
    log.warn('segundo-plano', 'No se pudo registrar la tarea periódica', e);
  }
}
