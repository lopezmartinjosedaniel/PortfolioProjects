import { sql } from 'drizzle-orm';
import * as Notifications from 'expo-notifications';
import {
  cacheDirectory,
  deleteAsync,
  readDirectoryAsync,
  writeAsStringAsync,
} from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

import { eraseCalendar } from '@/calendar/device';
import { exportSnapshot } from '@/db/backup';
import { db } from '@/db/client';
import { getLocal, setLocal } from '@/db/personalRepo';
import { getHousehold } from '@/db/repo';
import { toISODate } from '@/domain/dates';
import { exportCsv, exportJson, type ExportFormat, type ExportTables } from '@/domain/exportData';
import { clearSecrets } from '@/lib/secrets';
import { log } from '@/lib/log';
import { getSyncState, resetLocalData } from '@/sync/engine';
import {
  deleteHouseholdOnServer,
  fetchCurrentNotice,
  forgetMeOnServer,
  signOutHere,
  syncConfigured,
} from '@/sync/supabase';

/**
 * Privacidad y tus datos (0.66, fase 4; docs/cumplimiento.md): exportar, borrar mis datos,
 * borrar el hogar y el aviso de incidente.
 */

/** El hogar está (o ha estado) en el servidor: hay algo que borrar allí. */
export function householdOnServer(): boolean {
  return syncConfigured && getSyncState(db).lastSyncAt !== null;
}

export function exportTables(): ExportTables {
  return exportSnapshot(db, new Date()).tables as ExportTables;
}

const EXPORT_PREFIX = 'hogarin-datos-';

/**
 * Borra las exportaciones anteriores de la caché (0.88): llevan todos los datos del hogar y
 * no deben quedarse en el móvil. Se hace antes de cada exportación y al borrar los datos (no
 * justo después de compartir: la app de destino puede leer el archivo un rato después).
 */
export async function clearExports(): Promise<void> {
  if (!cacheDirectory) return;
  const names = await readDirectoryAsync(cacheDirectory).catch(() => [] as string[]);
  for (const name of names.filter((n) => n.startsWith(EXPORT_PREFIX))) {
    await deleteAsync(`${cacheDirectory}${name}`, { idempotent: true }).catch(() => undefined);
  }
}

/** Crea el archivo legible y abre el menú de compartir. */
export async function shareExport(format: ExportFormat): Promise<void> {
  await clearExports();
  const now = new Date();
  const tables = exportTables();
  const name = `${EXPORT_PREFIX}${toISODate(now)}.${format}`;
  const uri = `${cacheDirectory}${name}`;
  await writeAsStringAsync(
    uri,
    format === 'csv' ? exportCsv(tables) : exportJson(tables, now.toISOString()),
  );
  await Sharing.shareAsync(uri, {
    mimeType: format === 'csv' ? 'text/csv' : 'application/json',
    dialogTitle: 'Exportar mis datos de Hogarín',
  });
}

/** Deja este móvil como recién instalado: datos, ajustes, registro, avisos, secretos y sesión. */
async function eraseThisPhone() {
  // Antes que los ajustes: ahí está la lista de eventos que Hogarín puso en el calendario.
  await eraseCalendar();
  await clearExports();
  resetLocalData(db);
  db.run(sql`DELETE FROM local_settings WHERE 1 = 1`);
  db.run(sql`DELETE FROM app_log WHERE 1 = 1`);
  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => undefined);
  await clearSecrets().catch(() => undefined);
  await signOutHere();
}

/**
 * Borrar mis datos y salir. Primero en el servidor (si falla, por ejemplo sin conexión, no se
 * toca nada); luego en este móvil.
 */
export async function forgetMe(): Promise<void> {
  if (householdOnServer()) await forgetMeOnServer();
  await eraseThisPhone();
  log.info('privacidad', 'Datos borrados');
}

/** Borrar el hogar entero (solo quien lo creó): en el servidor y en este móvil. */
export async function deleteWholeHousehold(): Promise<void> {
  const household = getHousehold(db);
  if (household && householdOnServer()) await deleteHouseholdOnServer(household.id);
  await eraseThisPhone();
}

export const NOTICE_KEY = 'aviso.servidor';
export const NOTICE_SEEN_KEY = 'aviso.visto';

/** Trae el aviso de incidente al sincronizar y lo guarda para enseñarlo en Hoy. */
export async function refreshNotice(): Promise<void> {
  const notice = await fetchCurrentNotice().catch(() => null);
  const value = notice ? JSON.stringify(notice) : null;
  if (getLocal(db, NOTICE_KEY) !== value) setLocal(db, NOTICE_KEY, value);
}

/**
 * Hogares sin uso (0.83, lienzo de UX 22): cuándo este móvil volvió a crear en el servidor un
 * hogar que se había borrado tras 12 meses sin conexión. Hoy lo cuenta hasta «Entendido».
 */
export const RECREATED_KEY = 'hogar.recreado';
