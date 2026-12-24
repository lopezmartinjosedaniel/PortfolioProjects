import { getDocumentAsync } from 'expo-document-picker';
import { getRandomBytes } from 'expo-crypto';
import {
  cacheDirectory,
  readAsStringAsync,
  StorageAccessFramework,
  writeAsStringAsync,
} from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

import { exportSnapshot, importSnapshot, parseSnapshot, snapshotWasSynced } from '@/db/backup';
import { db } from '@/db/client';
import { getLocal, setLocal } from '@/db/personalRepo';
import { decryptBackup, encryptBackup } from '@/domain/backupCrypto';
import { toISODate } from '@/domain/dates';
import { ensureRecoveryCode, setRecoveryCode } from '@/lib/secrets';
import { RELINK_KEY, relinkAfterRestore, tryRecoverHousehold } from '@/sync/manager';
import { syncConfigured } from '@/sync/supabase';

/**
 * Copia de seguridad opcional (espec. HU1.4), cifrada con el código de recuperación.
 * - Manual: se crea el archivo y se comparte (Drive, correo, archivos…).
 * - Automática: una vez al día, en una carpeta elegida por la persona.
 */
const KEY_ENABLED = 'backup.enabled';
const KEY_DIR = 'backup.directory';
const KEY_FILE = 'backup.file';
const KEY_LAST = 'backup.last';
const DAY_MS = 24 * 60 * 60 * 1000;
const MIME = 'application/json';

export type BackupSettings = { enabled: boolean; directory: string | null; lastAt: string | null };

export function backupSettings(): BackupSettings {
  return {
    enabled: getLocal(db, KEY_ENABLED) === '1',
    directory: getLocal(db, KEY_DIR),
    lastAt: getLocal(db, KEY_LAST),
  };
}

async function encryptedNow(): Promise<string> {
  const code = await ensureRecoveryCode();
  const snapshot = JSON.stringify(exportSnapshot(db, new Date()));
  return JSON.stringify(encryptBackup(snapshot, code, getRandomBytes));
}

/** Crea la copia y abre el menú de compartir para guardarla donde se quiera. */
export async function shareBackup(): Promise<void> {
  const name = `hogarin-${toISODate(new Date())}.json`;
  const uri = `${cacheDirectory}${name}`;
  await writeAsStringAsync(uri, await encryptedNow());
  await Sharing.shareAsync(uri, { mimeType: MIME, dialogTitle: 'Guardar la copia de Hogarín' });
  setLocal(db, KEY_LAST, new Date().toISOString());
}

/** Activa la copia diaria: pide una carpeta (Android recuerda el permiso). */
export async function enableAutoBackup(): Promise<boolean> {
  const perm = await StorageAccessFramework.requestDirectoryPermissionsAsync();
  if (!perm.granted) return false;
  setLocal(db, KEY_DIR, perm.directoryUri);
  setLocal(db, KEY_FILE, null);
  setLocal(db, KEY_ENABLED, '1');
  await writeAutoBackup();
  return true;
}

export function disableAutoBackup() {
  setLocal(db, KEY_ENABLED, null);
}

/** Escribe la copia en la carpeta elegida, sobrescribiendo la anterior. */
async function writeAutoBackup() {
  const dir = getLocal(db, KEY_DIR);
  if (!dir) throw new Error('No hay carpeta para la copia');
  const content = await encryptedNow();
  let file = getLocal(db, KEY_FILE);
  try {
    if (!file) throw new Error('sin archivo');
    await writeAsStringAsync(file, content);
  } catch {
    file = await StorageAccessFramework.createFileAsync(dir, 'hogarin-copia', MIME);
    await writeAsStringAsync(file, content);
    setLocal(db, KEY_FILE, file);
  }
  setLocal(db, KEY_LAST, new Date().toISOString());
}

/** Al abrir la app: si la copia diaria toca, la hace. Devuelve el error, si lo hubo. */
export async function autoBackupIfDue(now = new Date()): Promise<string | null> {
  const s = backupSettings();
  if (!s.enabled) return null;
  if (s.lastAt && now.getTime() - new Date(s.lastAt).getTime() < DAY_MS) return null;
  try {
    await writeAutoBackup();
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

/** Elige un archivo de copia y lo lee (sin descifrar). null si se cancela. */
export async function pickBackupFile(): Promise<string | null> {
  const result = await getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (result.canceled || !result.assets?.[0]) return null;
  return readAsStringAsync(result.assets[0].uri);
}

export type RestoreResult =
  /** El hogar estaba en el servidor y se ha recuperado de allí (más reciente que la copia). */
  | 'server'
  /** Se han puesto los datos de la copia. */
  | 'file'
  /** Datos de la copia; el servidor ya no tenía el hogar y se ha vuelto a crear allí (D3). */
  | 'file-relinked'
  /** Datos de la copia; el hogar sigue en el servidor y el código no vale: hace falta invitación. */
  | 'file-unlinked'
  /** Datos de la copia; no se pudo hablar con el servidor: se volverá a intentar al sincronizar. */
  | 'file-pending';

/**
 * Restaura con el código (espec. HU1.4). Si el hogar de la copia estaba compartido y
 * el servidor reconoce el código, se recupera del servidor, que tiene lo último; si
 * no, se ponen los datos de la copia.
 */
export async function restoreBackup(file: string, code: string): Promise<RestoreResult> {
  // Descifrar primero comprueba el código y el archivo antes de tocar nada.
  const snapshot = parseSnapshot(decryptBackup(file, code));
  const synced = syncConfigured && snapshotWasSynced(snapshot);
  if (synced && (await tryRecoverHousehold(code))) return 'server';
  // Antes de poner los datos: una sincronización a la vez ya sabe que hay que volver a conectar.
  setLocal(db, RELINK_KEY, synced ? 'pendiente' : null);
  importSnapshot(db, snapshot);
  // Las copias se cifran con el código: se queda como código de este móvil.
  await setRecoveryCode(code, null);
  if (!synced) return 'file';
  const relinked = await relinkAfterRestore();
  return relinked === 'relinked'
    ? 'file-relinked'
    : relinked === 'exists'
      ? 'file-unlinked'
      : 'file-pending';
}
