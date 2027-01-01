/**
 * Versión web (0.112): deja la página «aislada entre orígenes», que es lo que pide SQLite en el
 * navegador. La primera vez registra el service worker (public/coi-sw.js) y recarga una sola vez.
 * Devuelve false si la página se va a recargar o no se puede aislar (se muestra un aviso).
 */
const RELOADED = 'hogarin.coi-recargada';

export async function isolateOrigin(): Promise<boolean> {
  if (globalThis.crossOriginIsolated) {
    sessionStorage.removeItem(RELOADED);
    return true;
  }
  const base = new URL('./', location.href);
  if ('serviceWorker' in navigator && window.isSecureContext) {
    try {
      await navigator.serviceWorker.register(new URL('coi-sw.js', base), {
        scope: base.pathname,
      });
      if (!sessionStorage.getItem(RELOADED)) {
        sessionStorage.setItem(RELOADED, '1');
        await navigator.serviceWorker.ready;
        location.reload();
        return false;
      }
    } catch (e) {
      console.warn('[web] no se pudo registrar el service worker', e);
    }
  }
  showUnsupported();
  return false;
}

function showUnsupported() {
  const root = document.getElementById('root');
  if (!root) return;
  root.innerHTML = '';
  const box = document.createElement('div');
  box.style.cssText =
    'margin:auto;max-width:420px;padding:24px;font:16px/1.5 system-ui;color:#1f2a24';
  const title = document.createElement('h1');
  title.textContent = 'Este navegador no puede abrir Hogarín';
  title.style.fontSize = '20px';
  const text = document.createElement('p');
  text.textContent =
    'Prueba con la última versión de Chrome, Edge, Firefox o Safari, fuera del modo privado. En Android, mejor la app.';
  box.append(title, text);
  root.append(box);
}

/** Solo rutas de la app: letras, números, guiones y barras (nada de «//» ni de otro sitio). */
export function safeRoute(value: string | null): string | null {
  if (!value) return null;
  return /^[a-z0-9-]+(\/[a-z0-9-]+)*\/?$/i.test(value) ? value : null;
}

/** Pasa «?ruta=unirse» a «/…/app/unirse», conservando el resto de la consulta y el «#». */
export function restoreRoute() {
  const url = new URL(location.href);
  const route = safeRoute(url.searchParams.get('ruta'));
  url.searchParams.delete('ruta');
  if (!route && url.href === location.href) return;
  const base = new URL('./', location.href).pathname;
  history.replaceState(null, '', `${base}${route ?? ''}${url.search}${url.hash}`);
}
