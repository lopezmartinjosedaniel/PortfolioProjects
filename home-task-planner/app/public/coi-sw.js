/*
 * Versión web de Hogarín (0.112, tablero 53, PL4 A).
 *
 * SQLite en el navegador necesita «aislamiento entre orígenes» (cabeceras COOP y COEP), y
 * GitHub Pages no deja ponerlas. Este service worker las añade a lo que sirve la propia web.
 * También repite la política de contenido de index.html como cabecera. No guarda nada en caché
 * ni toca las peticiones a otros sitios (Supabase).
 */
const CSP =
  "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; " +
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co; img-src 'self' data: blob:; " +
  "style-src 'self' 'unsafe-inline'; font-src 'self' data:; object-src 'none'; " +
  "base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (new URL(request.url).origin !== self.location.origin) return;
  if (request.cache === 'only-if-cached' && request.mode !== 'same-origin') return;
  event.respondWith(
    fetch(request).then((response) => {
      if (response.status === 0) return response;
      const headers = new Headers(response.headers);
      headers.set('Cross-Origin-Opener-Policy', 'same-origin');
      headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
      headers.set('Cross-Origin-Resource-Policy', 'same-origin');
      headers.set('X-Content-Type-Options', 'nosniff');
      // El 404 de GitHub Pages trae su propia política (con la huella de su script).
      if (request.mode === 'navigate' && response.ok) {
        headers.set('Content-Security-Policy', CSP);
        headers.set('Referrer-Policy', 'no-referrer');
      }
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    }),
  );
});
