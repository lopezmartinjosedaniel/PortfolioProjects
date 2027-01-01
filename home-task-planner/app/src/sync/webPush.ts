import { IS_WEB } from '@/lib/platform';

/**
 * Avisos web (0.114, lienzo de UX 53, PL7 A): el navegador se suscribe con la clave pública VAPID
 * y la dirección de su servicio de avisos se guarda en el servidor como «webpush:<dirección>».
 * Los avisos no llevan contenido: el service worker (public/coi-sw.js) enseña «hay novedades».
 */
export const VAPID_PUBLIC_KEY = process.env.EXPO_PUBLIC_VAPID_PUBLIC_KEY ?? '';
export const WEB_PUSH_PREFIX = 'webpush:';

export type WebPushState = 'unsupported' | 'default' | 'granted' | 'denied';

export function webPushToken(endpoint: string): string {
  return `${WEB_PUSH_PREFIX}${endpoint}`;
}

/** La clave pública en base64url, como la pide PushManager.subscribe. */
export function keyBytes(base64url: string): Uint8Array {
  const b64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/** Se puede pedir permiso en este navegador (y esta versión se compiló con la clave). */
export function webPushState(): WebPushState {
  if (!IS_WEB || !VAPID_PUBLIC_KEY) return 'unsupported';
  const g = globalThis as { Notification?: { permission: NotificationPermission } };
  if (!('serviceWorker' in navigator) || !('PushManager' in globalThis) || !g.Notification) {
    return 'unsupported';
  }
  return g.Notification.permission === 'default' ? 'default' : g.Notification.permission;
}

/** La suscripción de este navegador (la crea si hace falta). Solo con permiso ya dado. */
export async function currentSubscriptionToken(): Promise<string | null> {
  if (webPushState() !== 'granted') return null;
  const reg = await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyBytes(VAPID_PUBLIC_KEY) as BufferSource,
    }));
  return webPushToken(sub.endpoint);
}

/** Pide permiso (tiene que ser al tocar un botón, sobre todo en el iPhone). */
export async function askWebPushPermission(): Promise<WebPushState> {
  if (webPushState() === 'unsupported') return 'unsupported';
  const result = await Notification.requestPermission();
  return result === 'default' ? 'default' : result;
}
