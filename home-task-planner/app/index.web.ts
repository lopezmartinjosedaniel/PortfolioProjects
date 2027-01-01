// Entrada de la versión web (0.112, tablero 53, PL3 A). Sin widgets, avisos exactos ni tareas en
// segundo plano (son de Android). Antes de nada, la página se aísla (COOP/COEP) con el service
// worker: SQLite en el navegador lo necesita.
import { isolateOrigin, restoreRoute } from './src/web/isolate';

void (async () => {
  if (!(await isolateOrigin())) return;
  // Dirección interna que llegó por el 404 de GitHub Pages (descarga/generar.mjs).
  restoreRoute();
  // Que el navegador no borre la base de datos cuando le falte espacio (si lo permite).
  void navigator.storage?.persist?.().catch(() => false);
  // SQLite en el navegador se abre de forma asíncrona antes de cargar nada.
  const { openDatabaseAsync } = await import('expo-sqlite');
  await openDatabaseAsync('hogarin.db');
  require('expo-sqlite/localStorage/install');
  require('./src/lib/installLog');
  require('expo-router/entry');
  // Avisos web (0.114): el service worker pide sincronizar cuando llega uno.
  navigator.serviceWorker?.addEventListener('message', (event: MessageEvent) => {
    if ((event.data as { hogarin?: string } | null)?.hogarin !== 'sync') return;
    void import('./src/sync/manager').then((m) => m.syncNow()).catch(() => undefined);
  });
})();
