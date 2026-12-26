import { sql } from 'drizzle-orm';
import * as Notifications from 'expo-notifications';

import { db } from '@/db/client';
import { SYNCED_TABLES } from '@/db/migrations';
import { getLocal, setLocal } from '@/db/personalRepo';
import { localSettings } from '@/db/schema';
import { startOfWeek } from '@/domain/calendar';
import { toISODate } from '@/domain/dates';
import {
  CATEGORY_TASK,
  CHANNEL_REMINDERS,
  CHANNEL_REQUESTS,
  setupNotifications,
  type NotificationData,
} from '@/notifications/setup';

import {
  installedVersion,
  RELEASE_NOTES,
  UPDATE_DISMISSED_KEY,
  UPDATE_LATEST_KEY,
  UPDATE_SEEN_KEY,
} from './appUpdate';
import { log } from './log';

/**
 * Herramientas del modo de prueba (solo admin, Ajustes › Versión › 7 toques).
 * Ninguna escribe en tablas que se sincronizan: solo ajustes de este móvil y avisos locales.
 */
export const TEST_MODE_KEY = 'admin.pruebas';

export const isTestModeOn = () => getLocal(db, TEST_MODE_KEY) === '1';

export function setTestMode(on: boolean) {
  setLocal(db, TEST_MODE_KEY, on ? '1' : null);
  log.info('pruebas', on ? 'Modo de prueba activado' : 'Modo de prueba desactivado');
}

/** Hace creer a la app que hay una versión más nueva publicada (Hoy muestra el aviso). */
export function simulateUpdate() {
  const [a, b, c] = installedVersion().split('.').map(Number);
  setLocal(db, UPDATE_LATEST_KEY, `${a}.${b}.${(c ?? 0) + 1}`);
  setLocal(db, UPDATE_DISMISSED_KEY, null);
}

/** Vuelve a enseñar en Hoy las novedades de la versión instalada. */
export function replayReleaseNotes() {
  const previous = RELEASE_NOTES.find((n) => n.version !== installedVersion());
  setLocal(db, UPDATE_SEEN_KEY, previous?.version ?? '0.0.0');
}

type TestNotice = 'task' | 'request' | 'weekly';

/** Aviso local de prueba dentro de 5 s, con los mismos datos que uno real (al tocarlo hace lo mismo). */
export async function sendTestNotice(kind: TestNotice, task?: { id: string; title: string }) {
  await setupNotifications();
  const data: NotificationData =
    kind === 'task' && task
      ? { kind: 'task', taskId: task.id }
      : kind === 'weekly'
        ? { kind: 'weekly', week: startOfWeek(toISODate(new Date())) }
        : { kind: 'requests' };
  const content =
    kind === 'task'
      ? {
          title: task?.title ?? 'Tarea de prueba',
          body: 'Aviso de prueba de una tarea',
          categoryIdentifier: CATEGORY_TASK,
        }
      : kind === 'weekly'
        ? { title: 'Resumen de la semana (prueba)', body: 'Toca para ver el resumen.' }
        : { title: 'Petición de prueba', body: 'Así llega cuando alguien te pide una tarea.' };
  await Notifications.scheduleNotificationAsync({
    content: { ...content, data },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 5,
      channelId: kind === 'request' ? CHANNEL_REQUESTS : CHANNEL_REMINDERS,
    },
  });
  log.info('pruebas', `Aviso de prueba: ${kind}`);
}

/** Filas de cada tabla (para ver de un vistazo qué hay en el móvil). */
export function tableCounts(): { table: string; rows: number }[] {
  const names = [...SYNCED_TABLES.map((t) => t.name), 'outbox', 'local_settings', 'app_log'];
  return names.map((table) => ({
    table,
    rows: db.get<{ n: number }>(sql.raw(`SELECT COUNT(*) AS n FROM ${table}`))?.n ?? 0,
  }));
}

export function allLocalSettings() {
  // La copia del código de recuperación no se enseña ni se borra desde aquí.
  return db
    .select()
    .from(localSettings)
    .all()
    .filter((s) => s.key !== 'recuperacion.copia');
}

export function deleteLocalSetting(key: string) {
  setLocal(db, key, null);
  log.info('pruebas', `Ajuste borrado: ${key}`);
}
