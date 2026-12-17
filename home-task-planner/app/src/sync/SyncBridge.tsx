import { addDatabaseChangeListener } from 'expo-sqlite';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useHousehold } from '@/db/hooks';

import { loadSyncStatus, syncNow, syncSoon } from './manager';
import { listenHousehold, syncConfigured } from './supabase';

const EVERY_MS = 5 * 60_000;

/**
 * Mantiene el hogar sincronizado: al abrir la app, tras cada cambio local (con un
 * pequeño retraso), cuando el otro móvil cambia algo (Realtime) y cada 5 minutos.
 */
export function SyncBridge() {
  const { household } = useHousehold();
  const householdId = household?.id ?? null;

  useEffect(() => {
    loadSyncStatus();
  }, []);

  useEffect(() => {
    if (!syncConfigured || !householdId) return;
    syncNow().catch(() => undefined);
    const app = AppState.addEventListener('change', (s) => {
      if (s === 'active') syncNow().catch(() => undefined);
    });
    const local = addDatabaseChangeListener(({ tableName }) => {
      if (tableName === 'outbox') syncSoon();
    });
    const remote = listenHousehold(householdId, () => syncSoon(300));
    const interval = setInterval(() => {
      if (AppState.currentState === 'active') syncNow().catch(() => undefined);
    }, EVERY_MS);
    return () => {
      app.remove();
      local.remove();
      remote();
      clearInterval(interval);
    };
  }, [householdId]);

  return null;
}
