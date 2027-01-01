import { DOWNLOAD_PAGE } from '@/lib/links';

/**
 * Enlace de invitación (0.42.1): la página de descarga con el token, `…/hogarin/#t=<token>`.
 * Desde la 0.88 va tras «#»: el navegador no manda esa parte al servidor, así que el token no
 * queda en los registros de GitHub Pages. Los enlaces antiguos (`?t=`) siguen valiendo.
 * Es https, así que WhatsApp o el correo lo dejan tocar y cualquier cámara abre el QR. La
 * página ofrece descargar la app, abrirla ya con la invitación (`hogarin://unirse?t=…`) y
 * copiar el código.
 */
export function inviteLink(token: string): string {
  return `${DOWNLOAD_PAGE}#t=${token}`;
}

/**
 * Enlace para añadir otro dispositivo de la misma persona (0.111, MD1): el mismo, con «d=1»
 * para que la app no pida nombre. El servidor sabe igualmente de qué tipo es la invitación.
 */
export function deviceInviteLink(token: string): string {
  return `${DOWNLOAD_PAGE}#t=${token}&d=1`;
}

/** Si el enlace o el QR son de «Añadir otro dispositivo». */
export function isDeviceInvite(text: string): boolean {
  return /[?&#]t=[0-9a-f]{32}\b/i.test(text) && /[?&#]d=1\b/.test(text);
}

/** El mismo enlace para abrir la app directamente (lo usa la página). */
export function appInviteLink(token: string): string {
  return `hogarin://unirse?t=${token}`;
}

/** Saca el token de un enlace, de un QR o de un código pegado tal cual. */
export function parseInvite(text: string): string | null {
  const trimmed = text.trim();
  const fromLink = /[?&#]t=([0-9a-f]{32})\b/i.exec(trimmed);
  if (fromLink) return fromLink[1].toLowerCase();
  const bare = /^[0-9a-f]{32}$/i.exec(trimmed.replace(/[\s-]/g, ''));
  return bare ? bare[0].toLowerCase() : null;
}

/** El código en grupos de 4 para leerlo o dictarlo. */
export function formatInviteCode(token: string): string {
  return token.match(/.{1,4}/g)?.join(' ') ?? token;
}
