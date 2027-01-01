// Avisos web (0.114, lienzo de UX 53, PL7 A): Web Push con VAPID (RFC 8292), sin librerías y sin
// contenido: el navegador que lo recibe solo enseña «hay novedades» y la app sincroniza al
// abrirse. Sin cuerpo no hace falta cifrar nada (RFC 8291). Funciona en Deno y en Node 20+.
//
// Secretos de la función: VAPID_PUBLIC_KEY (65 bytes sin comprimir, base64url) y
// VAPID_PRIVATE_KEY (32 bytes, base64url). Se crean con `node scripts/vapid.mjs`.

export type Vapid = { publicKey: string; privateKey: string; subject: string };

export const WEB_PREFIX = "webpush:";
/** A quién escribir si hay problemas con los avisos (una URL pública, sin correo). */
const SUBJECT =
  "https://lopezmartinjosedaniel.github.io/PortfolioProjects/hogarin/";

/** Lo mismo que public.web_push_endpoint_ok en el servidor: solo servicios conocidos. */
const ENDPOINT =
  /^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)\/[A-Za-z0-9_~:%./?=&+-]+$/;

export function endpointOk(endpoint: string): boolean {
  return endpoint.length <= 2048 && ENDPOINT.test(endpoint);
}

export function isWebToken(token: string): boolean {
  return token.startsWith(WEB_PREFIX);
}

function b64urlToBytes(s: string): Uint8Array {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(
    atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4)),
    (c) => c.charCodeAt(0),
  );
}

function base64url(data: Uint8Array | string): string {
  const bytes =
    typeof data === "string" ? new TextEncoder().encode(data) : data;
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Las claves de los secretos, o null si faltan o no tienen el tamaño que toca. */
export function vapidFromEnv(
  publicKey?: string,
  privateKey?: string,
): Vapid | null {
  if (!publicKey || !privateKey) return null;
  try {
    const pub = b64urlToBytes(publicKey);
    const priv = b64urlToBytes(privateKey);
    if (pub.length !== 65 || pub[0] !== 4 || priv.length !== 32) return null;
  } catch {
    return null;
  }
  return { publicKey, privateKey, subject: SUBJECT };
}

/** JWT ES256 para el servicio de avisos de `audience` (origen del endpoint), válido 12 h. */
export async function vapidJwt(
  v: Vapid,
  audience: string,
  nowSeconds: number,
): Promise<string> {
  const pub = b64urlToBytes(v.publicKey);
  const key = await crypto.subtle.importKey(
    "jwk",
    {
      kty: "EC",
      crv: "P-256",
      d: v.privateKey,
      x: base64url(pub.slice(1, 33)),
      y: base64url(pub.slice(33, 65)),
      ext: false,
    },
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  const header = base64url(JSON.stringify({ typ: "JWT", alg: "ES256" }));
  const claims = base64url(
    JSON.stringify({
      aud: audience,
      exp: nowSeconds + 12 * 3600,
      sub: v.subject,
    }),
  );
  // Web Crypto da la firma ya como r||s, que es lo que pide JWS.
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    key,
    new TextEncoder().encode(`${header}.${claims}`),
  );
  return `${header}.${claims}.${base64url(new Uint8Array(signature))}`;
}

/** Suscripción que ya no existe (se quitó el permiso o se borró la web): se puede borrar. */
export function isDeadSubscription(status: number): boolean {
  return status === 404 || status === 410;
}

/** Envía un aviso sin contenido a cada suscripción web. Devuelve cuántos llegaron y los muertos. */
export async function sendWeb(
  v: Vapid,
  tokens: string[],
  fetcher = fetch,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<{ sent: number; dead: string[] }> {
  let sent = 0;
  const dead: string[] = [];
  const jwts = new Map<string, Promise<string>>();
  await Promise.all(
    tokens.map(async (token) => {
      const endpoint = token.slice(WEB_PREFIX.length);
      // Nunca a otro sitio (el servidor ya no lo guarda; esto es por si acaso).
      if (!endpointOk(endpoint)) {
        dead.push(token);
        return;
      }
      const audience = new URL(endpoint).origin;
      if (!jwts.has(audience))
        jwts.set(audience, vapidJwt(v, audience, nowSeconds));
      const res = await fetcher(endpoint, {
        method: "POST",
        headers: {
          Authorization: `vapid t=${await jwts.get(audience)}, k=${v.publicKey}`,
          TTL: "3600",
          Urgency: "high",
          // Si llegan varios antes de entregarse, se queda el último.
          Topic: "sync",
          "Content-Length": "0",
        },
      });
      if (res.ok) sent++;
      else if (isDeadSubscription(res.status)) dead.push(token);
    }),
  );
  return { sent, dead };
}
