// Firebase Cloud Messaging (API HTTP v1) con una cuenta de servicio, sin librerías:
// se firma un JWT RS256 con Web Crypto y se cambia por un token de acceso de Google.
// Funciona igual en Deno (Supabase Edge Functions) y en Node 20+ (pruebas).

export type ServiceAccount = { project_id: string; client_email: string; private_key: string };

const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';

function base64url(data: Uint8Array | string): string {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function pemToDer(pem: string): Uint8Array {
  const body = pem
    .replace(/-----(BEGIN|END) PRIVATE KEY-----/g, '')
    .replace(/\\n/g, '')
    .replace(/\s+/g, '');
  return Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
}

/** JWT firmado para pedir un token de acceso a Google (válido 1 h). */
export async function signedJwt(sa: ServiceAccount, nowSeconds: number): Promise<string> {
  const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = base64url(
    JSON.stringify({
      iss: sa.client_email,
      scope: SCOPE,
      aud: TOKEN_URL,
      iat: nowSeconds,
      exp: nowSeconds + 3600,
    }),
  );
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToDer(sa.private_key),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(`${header}.${claims}`),
  );
  return `${header}.${claims}.${base64url(new Uint8Array(signature))}`;
}

export async function accessToken(sa: ServiceAccount, fetcher = fetch): Promise<string> {
  const jwt = await signedJwt(sa, Math.floor(Date.now() / 1000));
  const res = await fetcher(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `grant_type=${encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer')}&assertion=${jwt}`,
  });
  const json = (await res.json()) as { access_token?: string; error_description?: string };
  if (!res.ok || !json.access_token) {
    throw new Error(`Google no dio acceso: ${json.error_description ?? res.status}`);
  }
  return json.access_token;
}

/**
 * Mensaje solo de datos («sincroniza ya»), sin texto: el móvil que lo recibe baja los cambios y
 * enseña él mismo los avisos. Alta prioridad para despertar la app; se agrupan si llegan varios.
 */
export function syncMessage(token: string, householdId: string) {
  return {
    message: {
      token,
      data: { hogarin: 'sync', household: householdId },
      android: { priority: 'HIGH', collapse_key: 'sync', ttl: '3600s' },
    },
  };
}

/** El token ya no existe (app desinstalada o token cambiado): se puede borrar. */
export function isDeadToken(status: number, body: string): boolean {
  return status === 404 || /UNREGISTERED|registration-token-not-registered/i.test(body);
}

/** Envía a cada token. Devuelve cuántos llegaron y los tokens muertos. */
export async function sendAll(
  sa: ServiceAccount,
  tokens: string[],
  householdId: string,
  fetcher = fetch,
): Promise<{ sent: number; dead: string[] }> {
  if (tokens.length === 0) return { sent: 0, dead: [] };
  const access = await accessToken(sa, fetcher);
  const url = `https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`;
  let sent = 0;
  const dead: string[] = [];
  await Promise.all(
    tokens.map(async (token) => {
      const res = await fetcher(url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(syncMessage(token, householdId)),
      });
      if (res.ok) sent++;
      else if (isDeadToken(res.status, await res.text())) dead.push(token);
    }),
  );
  return { sent, dead };
}
