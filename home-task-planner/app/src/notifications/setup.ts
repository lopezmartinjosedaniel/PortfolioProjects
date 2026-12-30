import * as Notifications from 'expo-notifications';
import { AndroidImportance, AndroidNotificationVisibility } from 'expo-notifications';

import { lockChannel } from '@/domain/lockScreen';

import { colors } from '@/ui/theme';

export const CHANNEL_REMINDERS = 'avisos';
export const CHANNEL_TIMER = 'temporizador';
export const CHANNEL_REQUESTS = 'peticiones';
export const CHANNEL_MESSAGES = 'mensajes';

export const CATEGORY_TASK = 'tarea';
export const CATEGORY_ROUTINE = 'rutina';
export const CATEGORY_TIMER_RUNNING = 'temporizador-en-marcha';
export const CATEGORY_TIMER_PAUSED = 'temporizador-en-pausa';

export const ACTION_DONE = 'hecha';
export const ACTION_POSTPONE = 'aplazar';
export const ACTION_TIMER = 'temporizador';
export const ACTION_START_ROUTINE = 'empezar';
export const ACTION_TIMER_PAUSE = 'temporizador-pausar';
export const ACTION_TIMER_RESUME = 'temporizador-reanudar';
export const ACTION_TIMER_STOP = 'temporizador-detener';
export const ACTION_TIMER_DONE = 'temporizador-hecha';
export const TIMER_ACTIONS = [
  ACTION_TIMER_PAUSE,
  ACTION_TIMER_RESUME,
  ACTION_TIMER_STOP,
  ACTION_TIMER_DONE,
] as const;
export type TimerAction = (typeof TIMER_ACTIONS)[number];

export const TIMER_NOTIFICATION_ID = 'temporizador-en-marcha';

/** Datos que viajan en cada notificación para saber qué hacer al tocarla. */
export type NotificationData =
  | { kind: 'task'; taskId: string }
  | { kind: 'routine'; routineId: string }
  | { kind: 'timer'; stamp?: string }
  | { kind: 'requests' }
  /** Mensajes del hogar (0.104): abre la pestaña «Mensajes». */
  | { kind: 'messages' }
  | { kind: 'weekly'; week: string }
  /** Varias tareas a la vez o el resumen del día (0.73): abre Hoy. */
  | { kind: 'today'; day: string };

let ready: Promise<void> | null = null;

/** Canales, acciones y comportamiento con la app abierta. Idempotente. */
export function setupNotifications(): Promise<void> {
  ready ??= (async () => {
    Notifications.setNotificationHandler({
      handleNotification: async (notification) => {
        const data = notification.request.content.data as NotificationData | undefined;
        // El temporizador ya se ve en la app: no lo mostramos como banner.
        const isTimer = data?.kind === 'timer';
        return {
          shouldShowBanner: !isTimer,
          shouldShowList: true,
          shouldPlaySound: !isTimer,
          shouldSetBadge: false,
        };
      },
    });
    const channels = [
      {
        id: CHANNEL_REMINDERS,
        name: 'Avisos de tareas y rutinas',
        importance: AndroidImportance.HIGH,
        lightColor: colors.primary,
      },
      {
        id: CHANNEL_REQUESTS,
        name: 'Peticiones entre la casa',
        importance: AndroidImportance.HIGH,
        lightColor: colors.primary,
      },
      {
        id: CHANNEL_MESSAGES,
        name: 'Mensajes del hogar',
        importance: AndroidImportance.DEFAULT,
        lightColor: colors.primary,
      },
      {
        id: CHANNEL_TIMER,
        name: 'Temporizador en marcha',
        importance: AndroidImportance.LOW,
        sound: null,
        vibrationPattern: null,
        enableVibrate: false,
      },
    ];
    for (const { id, ...channel } of channels) {
      await Notifications.setNotificationChannelAsync(id, channel);
      // «No mostrar» en la pantalla bloqueada (0.88): el mismo canal, oculto con el móvil bloqueado.
      await Notifications.setNotificationChannelAsync(lockChannel(id, 'hidden'), {
        ...channel,
        name: `${channel.name} (oculto con el móvil bloqueado)`,
        lockscreenVisibility: AndroidNotificationVisibility.SECRET,
      });
    }
    await Notifications.setNotificationCategoryAsync(CATEGORY_TASK, [
      { identifier: ACTION_DONE, buttonTitle: 'Hecha' },
      { identifier: ACTION_POSTPONE, buttonTitle: 'Aplazar a mañana' },
      { identifier: ACTION_TIMER, buttonTitle: 'Temporizador' },
    ]);
    // Botones del temporizador: se atienden sin abrir la app (tarea en segundo plano).
    const background = { opensAppToForeground: false };
    await Notifications.setNotificationCategoryAsync(CATEGORY_TIMER_RUNNING, [
      { identifier: ACTION_TIMER_PAUSE, buttonTitle: 'Pausar', options: background },
      { identifier: ACTION_TIMER_STOP, buttonTitle: 'Detener', options: background },
      { identifier: ACTION_TIMER_DONE, buttonTitle: 'Hecha', options: background },
    ]);
    await Notifications.setNotificationCategoryAsync(CATEGORY_TIMER_PAUSED, [
      { identifier: ACTION_TIMER_RESUME, buttonTitle: 'Reanudar', options: background },
      { identifier: ACTION_TIMER_STOP, buttonTitle: 'Detener', options: background },
      { identifier: ACTION_TIMER_DONE, buttonTitle: 'Hecha', options: background },
    ]);
    await Notifications.setNotificationCategoryAsync(CATEGORY_ROUTINE, [
      { identifier: ACTION_START_ROUTINE, buttonTitle: 'Empezar rutina' },
    ]);
  })().catch((error) => {
    ready = null;
    throw error;
  });
  return ready;
}

export type PermissionState = 'granted' | 'denied' | 'undetermined';

export async function getNotificationPermission(): Promise<PermissionState> {
  const { status } = await Notifications.getPermissionsAsync();
  return status as PermissionState;
}

/** Pide permiso de notificaciones si aún no se ha concedido (Android 13+). */
export async function ensureNotificationPermission(): Promise<boolean> {
  await setupNotifications();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

/** Avisos a la hora exacta (Android 12+): sin este permiso pueden llegar unos minutos tarde. */
export async function getExactAlarmPermission(): Promise<boolean> {
  const response = await Notifications.getExactAlarmPermissionsAsync();
  return response.granted;
}

export async function requestExactAlarmPermission(): Promise<boolean> {
  const response = await Notifications.requestExactAlarmPermissionsAsync();
  return response.granted;
}
