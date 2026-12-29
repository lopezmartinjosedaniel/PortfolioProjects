import Constants from 'expo-constants';
import * as Battery from 'expo-battery';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Linking, Platform } from 'react-native';

import { formatRelativeDay, toISODate } from '@/domain/dates';
import { brandOf, noticeChecks, type CheckInput } from '@/domain/noticeCheck';
import { formatTime } from '@/domain/time';
import { log } from '@/lib/log';

import { getExactAlarmPermission, setupNotifications } from './setup';

// El de la app instalada: app.hogarin o, en Hogarín Dev, app.hogarin.dev.
const PACKAGE =
  (Constants.expoConfig?.android as { package?: string } | undefined)?.package ?? 'app.hogarin';

export function deviceBrand() {
  const c = (Platform.constants ?? {}) as { Manufacturer?: string; Brand?: string };
  return brandOf(c.Manufacturer ?? c.Brand ?? null);
}

/** Fecha del próximo aviso programado, en milisegundos; null si no hay o no se sabe. */
function triggerTime(r: Notifications.NotificationRequest): number | null {
  const t = r.trigger as { type?: string; value?: number; date?: number | string } | null;
  if (!t) return null;
  const v = t.value ?? (typeof t.date === 'number' ? t.date : t.date ? Date.parse(t.date) : null);
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

/** Junta lo que hace falta para «Comprobar avisos» (QA2). */
export async function gatherNoticeCheck(remindersOn: boolean, now = new Date()) {
  await setupNotifications().catch(() => undefined);
  const [perm, exact, battery, channels, scheduled] = await Promise.all([
    Notifications.getPermissionsAsync(),
    getExactAlarmPermission().catch(() => true),
    Battery.isBatteryOptimizationEnabledAsync().catch(() => null),
    Notifications.getNotificationChannelsAsync().catch(() => []),
    Notifications.getAllScheduledNotificationsAsync().catch(() => []),
  ]);
  const off = (channels ?? [])
    .filter((c) => c.importance === AndroidImportance.NONE)
    .map((c) => c.name ?? c.id)
    .filter((n): n is string => !!n);
  const times = scheduled
    .map(triggerTime)
    .filter((t): t is number => t !== null && t > now.getTime())
    .sort((a, b) => a - b);
  const next = times.length
    ? (() => {
        const d = new Date(times[0]);
        return `${formatRelativeDay(toISODate(d), toISODate(now))} a las ${formatTime(d.getHours() * 60 + d.getMinutes())}`;
      })()
    : null;
  const input: CheckInput = {
    permission: perm.status as CheckInput['permission'],
    canAskAgain: perm.canAskAgain,
    remindersOn,
    exact,
    batteryOptimized: Platform.OS === 'android' ? battery : null,
    channelsOff: off,
    scheduled: scheduled.length,
    next,
    brand: deviceBrand(),
  };
  return noticeChecks(input);
}

/** Abre un ajuste de Android; si el fabricante no lo tiene, los ajustes de la app. */
async function open(action: string, extra?: Record<string, string>) {
  try {
    await IntentLauncher.startActivityAsync(action, extra ? { extra } : undefined);
  } catch (error) {
    log.warn('avisos', 'Ajuste de Android no disponible', error);
    await Linking.openSettings();
  }
}

export const openBatterySettings = () =>
  open(IntentLauncher.ActivityAction.IGNORE_BATTERY_OPTIMIZATION_SETTINGS);

export const openAppSettings = () => Linking.openSettings();

export const openChannelSettings = () =>
  open(IntentLauncher.ActivityAction.APP_NOTIFICATION_SETTINGS, {
    'android.provider.extra.APP_PACKAGE': PACKAGE,
  });

/** Xiaomi: pantalla de «Inicio automático» de su gestor de seguridad. */
export async function openXiaomiAutostart() {
  try {
    await IntentLauncher.startActivityAsync('android.intent.action.MAIN', {
      packageName: 'com.miui.securitycenter',
      className: 'com.miui.permcenter.autostart.AutoStartManagementActivity',
    });
  } catch (error) {
    log.warn('avisos', 'Inicio automático no disponible', error);
    await Linking.openSettings();
  }
}
