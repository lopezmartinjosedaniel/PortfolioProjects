import { getDocumentAsync } from 'expo-document-picker';
import { getRandomBytes } from 'expo-crypto';
import {
  cacheDirectory,
  readAsStringAsync,
  StorageAccessFramework,
  writeAsStringAsync,
} from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

import { exportSnapshot, importSnapshot, parseSnapshot } from '@/db/backup';
import { db } from '@/db/client';
import { getLocal, setLocal } from '@/db/personalRepo';
import { decryptBackup, encryptBackup } from '@/domain/backupCrypto';
import { toISODate } from '@/domain/dates';
import { ensureRecoveryCode } from '@/lib/secrets';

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

/** Descifra con el código y sustituye los datos de este móvil por los de la copia. */
export function restoreBackup(file: string, code: string) {
  const snapshot = parseSnapshot(decryptBackup(file, code));
  importSnapshot(db, snapshot);
}
