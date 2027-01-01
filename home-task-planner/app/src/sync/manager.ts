import { eq, sql } from 'drizzle-orm';
import Constants from 'expo-constants';
import { useSyncExternalStore } from 'react';

import { db } from '@/db/client';
import { MEMBER_COLORS, pendingOfflineIds, setPendingOfflineIds } from '@/db/offline';
import { getLocal, setLocal } from '@/db/personalRepo';
import { parseAdminIds } from '@/db/admin';
import { exportSnapshot, mergeSnapshot, type Snapshot } from '@/db/backup';
import { getHousehold, getMe } from '@/db/repo';
import { householdSettings, members } from '@/db/schema';
import { expireRequests } from '@/db/requests';
import { autoRebalance } from '@/db/rebalance';
import { assignPending } from '@/db/sharing';
import { toISODate } from '@/domain/dates';
import { reconnectCode } from '@/domain/recovery';

import { newId } from '@/lib/id';
import { log } from '@/lib/log';
import {
  ensureRecoveryCode,
  markRecoveryRegistered,
  newRecoveryCode,
  recoveryRegisteredFor,
  setRecoveryCode,
} from '@/lib/secrets';

import {
  enqueueAll,
  getSyncState,
  pendingChanges,
  resetLocalData,
  setSyncResult,
  syncOnce,
} from './engine';
import {
  acceptInvite,
  addOfflineMemberOnServer,
  createDeviceInvite,
  createInvite,
  type Device,
  ensureUserId,
  recover,
  registerHousehold,
  restoreHouseholdOnServer,
  myDevices,
  removeDevice,
  serverSchemaStatus,
  setDeviceLabel,
  setRecovery,
  supabaseTransport,
  syncConfigured,
} from './supabase';
import { notifyOthers, registerPushToken } from './push';
import { flushFeedback, hasQueuedFeedback } from '@/lib/feedback';
import { refreshNotice, RECREATED_KEY } from '@/lib/privacy';
import { flushUsage } from '@/lib/usage';
import {
  appUpdateError,
  missingMigrations,
  missingMigrationsError,
  requiredAppVersion,
} from './serverSchema';

/**
 * Colores de las personas; quien crea el hogar tiene el verde (ME_COLOR). El ámbar
 * queda reservado para «Ambos». Orden comprobado para daltonismo (ver ui/theme.ts).
 */
export { MEMBER_COLORS };

export type SyncStatus = {
  configured: boolean;
  phase: 'off' | 'idle' | 'syncing' | 'error';
  lastSyncAt: string | null;
  error: string | null;
  pending: number;
};

let status: SyncStatus = {
  configured: syncConfigured,
  phase: syncConfigured ? 'idle' : 'off',
  lastSyncAt: null,
  error: null,
  pending: 0,
};
const listeners = new Set<() => void>();

function setStatus(patch: Partial<SyncStatus>) {
  status = { ...status, ...patch };
  listeners.forEach((l) => l());
}

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => status,
  );
}

/** Carga el estado guardado (última sincronización, error) al arrancar. */
export function loadSyncStatus() {
  const saved = getSyncState(db);
  setStatus({
    lastSyncAt: saved.lastSyncAt,
    error: saved.lastError,
    pending: pendingChanges(db),
    phase: !syncConfigured ? 'off' : saved.lastError ? 'error' : 'idle',
  });
}

function rawRow(table: 'households' | 'members', id: string) {
  const [row] = db.all(sql`SELECT * FROM ${sql.identifier(table)} WHERE id = ${id}`) as Record<
    string,
    unknown
  >[];
  return row;
}

/**
 * Copia restaurada de un hogar que estaba en el servidor, pero cuyo código ya no vale (D3):
 * - 'pendiente': hay que volver a crear el hogar en el servidor (lo intenta cada sincronización);
 * - 'existe': el hogar sigue en el servidor con otras personas; hace falta una invitación de
 *   «Nuevo móvil», y al unirse se añade lo que solo tenía la copia.
 */
export const RELINK_KEY = 'copia.religar';

const RELINK_EXISTS =
  'El hogar de la copia sigue en el servidor, pero tu código ya no vale. Pide una invitación de «Nuevo móvil»: al unirte se añadirá lo que solo tenga la copia.';

/** Crea en el servidor el hogar que guarda este móvil, con sus personas (restore_household). */
async function recreateOnServer() {
  const household = getHousehold(db);
  const me = getMe(db);
  if (!household || !me) return;
  const people = db.all(sql`SELECT * FROM members`) as Record<string, unknown>[];
  const settings = db.select().from(householdSettings).all()[0];
  await restoreHouseholdOnServer(
    rawRow('households', household.id),
    people.map(({ is_me: _isMe, user_id: _userId, ...rest }) => rest),
    me.id,
    parseAdminIds(settings?.adminMemberIds),
  );
}

/**
 * Hogares sin uso (0.83, lienzo de UX 22, HA3): el servidor borra un hogar al que ningún móvil
 * se conecta en 12 meses. Si este móvil vuelve, lo crea de nuevo desde lo que guarda y Hoy
 * lo cuenta. Si el hogar sigue en el servidor (p. ej. un admin sacó a esta persona), no hace nada.
 */
export const DELETED_BY_OWNER =
  'Quien creó el hogar lo ha borrado del servidor. Lo que hay en este móvil sigue aquí; para seguir, crea un hogar nuevo o únete a otro.';

async function recreatePurged(userId: string): Promise<boolean> {
  const me = getMe(db);
  if (!me || me.userId !== userId) return false;
  try {
    await recreateOnServer();
  } catch (e) {
    log.warn('sync', 'El hogar no se ha podido volver a crear', e);
    // Borrado a propósito por quien lo creó (sexta fase de seguridad): no vuelve desde aquí.
    if (e instanceof Error && /lo borró del servidor/i.test(e.message))
      throw new Error(DELETED_BY_OWNER);
    return false;
  }
  setLocal(db, RECREATED_KEY, new Date().toISOString());
  enqueueAll(db);
  log.info('sync', 'Hogar borrado por falta de uso: se ha vuelto a crear desde este móvil');
  return true;
}

/** Vuelve a crear en el servidor el hogar restaurado de una copia. */
async function relinkRestored(userId: string) {
  const household = getHousehold(db);
  const me = getMe(db);
  if (!household || !me) return;
  try {
    await recreateOnServer();
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    if (/este hogar ya existe/i.test(message)) {
      setLocal(db, RELINK_KEY, 'existe');
      throw new Error(RELINK_EXISTS);
    }
    throw e;
  }
  // Yo soy yo con esta sesión. Las demás personas bajan del servidor sin móvil (misma fecha de
  // cambio: gana la fila del servidor) hasta que acepten una invitación de «Nuevo móvil».
  if (me.userId !== userId) {
    db.update(members)
      .set({ userId, updatedAt: new Date().toISOString() })
      .where(eq(members.id, me.id))
      .run();
  }
  setLocal(db, RELINK_KEY, null);
  enqueueAll(db);
  log.info('sync', 'Copia restaurada: el hogar se ha vuelto a crear en el servidor');
}

/**
 * Tras restaurar una copia de un hogar compartido cuyo código ya no reconoce el servidor:
 * intenta volver a crearlo allí. 'relinked' si se ha conseguido; 'exists' si el hogar sigue en el
 * servidor (hace falta una invitación); 'pending' si no se pudo (sin conexión): se reintentará.
 */
export async function relinkAfterRestore(): Promise<'relinked' | 'exists' | 'pending'> {
  if (running) await running;
  try {
    await relinkRestored(await ensureUserId());
    void syncNow();
    return 'relinked';
  } catch (e) {
    log.warn('sync', 'Copia restaurada: no se pudo volver a conectar el hogar', e);
    return getLocal(db, RELINK_KEY) === 'existe' ? 'exists' : 'pending';
  }
}

/**
 * La primera vez que un hogar creado en este móvil se conecta: lo registra en el
 * servidor con su creador y pone en la cola todo lo que ya existía.
 */
async function connectHousehold(userId: string) {
  const household = getHousehold(db);
  const me = getMe(db);
  if (!household || !me || me.userId === userId) return;
  // Ya estaba conectado con otra sesión: es una reinstalación o un móvil nuevo.
  if (me.userId) return reconnectInstall(me.id, userId);
  await registerHousehold(rawRow('households', household.id), rawRow('members', me.id));
  db.update(members)
    .set({ userId, updatedAt: new Date().toISOString() })
    .where(eq(members.id, me.id))
    .run();
  enqueueAll(db);
}

/** El servidor ya se comprobó completo en esta sesión de la app. */
let schemaChecked = false;

/**
 * Antes de sincronizar, comprueba que el servidor tiene todas las migraciones. Si falta
 * alguna no se sincroniza: lo pendiente se queda en el móvil y sube cuando se arregle,
 * en vez de que el servidor descarte columnas en silencio.
 */
async function checkServerSchema() {
  if (schemaChecked) return;
  const status = await serverSchemaStatus();
  // Primero la versión: una app antigua no conoce las migraciones nuevas.
  const appVersion = Constants.expoConfig?.version ?? '0.0.0';
  const min = requiredAppVersion(status, appVersion);
  if (min) throw appUpdateError(appVersion, min);
  const missing = missingMigrations(status);
  if (missing.length > 0) throw missingMigrationsError(missing);
  schemaChecked = true;
}

async function runOnce() {
  if (!getHousehold(db) || !getMe(db)) return;
  const pending = pendingChanges(db);
  setStatus({ phase: 'syncing', pending });
  const started = Date.now();
  try {
    const userId = await ensureUserId();
    await checkServerSchema();
    const relink = getLocal(db, RELINK_KEY);
    if (relink === 'existe') throw new Error(RELINK_EXISTS);
    if (relink === 'pendiente') await relinkRestored(userId);
    await connectHousehold(userId);
    await registerOfflineMembers();
    const pushed = pendingChanges(db) > 0;
    try {
      await syncOnce(db, supabaseTransport, userId);
    } catch (e) {
      const notMember = e instanceof Error && /No perteneces a este hogar/i.test(e.message);
      if (!notMember || !(await recreatePurged(userId))) throw e;
      await syncOnce(db, supabaseTransport, userId);
    }
    await registerRecoveryCode();
    // Lo bajado puede traer tareas o personas nuevas: se asignan y se suben.
    const now = new Date();
    // Peticiones sin respuesta en 24 h: la tarea queda pendiente del hogar.
    const expired = expireRequests(db, now);
    let changed = pushed;
    // Ajuste automático del reparto (0.84, RA1): una vez al día, con lo ya bajado.
    const auto = autoRebalance(db, toISODate(now), now)?.length ?? 0;
    if (assignPending(db, toISODate(now), now) + expired + auto > 0) {
      await syncOnce(db, supabaseTransport, userId);
      changed = true;
    }
    const household = getHousehold(db);
    const me = getMe(db);
    if (household && me) {
      void registerPushToken(household.id, me.id);
      // Avisa al momento a los demás móviles de lo que se acaba de subir.
      if (changed) void notifyOthers(household.id);
      // Sugerencias que no se pudieron enviar sin conexión.
      if (hasQueuedFeedback()) void flushFeedback();
      // Aviso de incidente de seguridad, si lo hay (0.66).
      void refreshNotice();
      void flushUsage();
      void sendDeviceLabel();
    }
    const saved = getSyncState(db);
    setStatus({ phase: 'idle', error: null, lastSyncAt: saved.lastSyncAt, pending: 0 });
    log.info('sync', `Sincronizado (${pending} cambios por subir, ${Date.now() - started} ms)`);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    log.error('sync', 'Error al sincronizar', e);
    setSyncResult(db, { error: message });
    setStatus({ phase: 'error', error: message, pending: pendingChanges(db) });
  }
}

let running: Promise<void> | null = null;
let again = false;

/** Sincroniza ahora (si ya hay una en marcha, repite al terminar). */
export function syncNow(): Promise<void> {
  if (!syncConfigured) return Promise.resolve();
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      await runOnce();
    } while (again);
  })().finally(() => {
    running = null;
  });
  return running;
}

let timer: ReturnType<typeof setTimeout> | null = null;

/** Sincroniza dentro de un momento, agrupando varios cambios seguidos. */
export function syncSoon(delayMs = 2000) {
  if (!syncConfigured) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    syncNow().catch(() => undefined);
  }, delayMs);
  setStatus({ pending: pendingChanges(db) });
}

/**
 * Copia del código de recuperación en la base de datos del móvil. A diferencia del almacén
 * seguro (cuyas claves no salen del móvil), esta sí entra en la copia de seguridad de Android:
 * al reinstalar o pasar a un móvil nuevo, la app recupera el hogar sola (pendientes D4).
 */
export const CODE_COPY_KEY = 'recuperacion.copia';

function saveCodeCopy(code: string, member: string) {
  const raw = JSON.stringify({ code, member });
  if (getLocal(db, CODE_COPY_KEY) !== raw) setLocal(db, CODE_COPY_KEY, raw);
}

/**
 * Varios dispositivos por persona (0.111, lienzo de UX 35, MD1 A): este dispositivo es uno de
 * más de su persona (la tablet además del móvil). El código de recuperación sigue en el
 * principal, así que aquí no se crea ni se registra.
 */
export const EXTRA_DEVICE_KEY = 'dispositivo.extra';
/** Nombre de este dispositivo ya enviado al servidor. */
export const DEVICE_LABEL_KEY = 'dispositivo.nombre';

export function isExtraDevice(): boolean {
  return getLocal(db, EXTRA_DEVICE_KEY) === '1';
}

/** Nombre del dispositivo para «Tus dispositivos» (el que tiene en Android). */
export function deviceLabel(): string | null {
  const name = Constants.deviceName?.trim();
  return name ? name.slice(0, 60) : null;
}

async function sendDeviceLabel() {
  const label = deviceLabel();
  if (!label || getLocal(db, DEVICE_LABEL_KEY) === label) return;
  try {
    await setDeviceLabel(label);
    setLocal(db, DEVICE_LABEL_KEY, label);
  } catch (e) {
    log.warn('sync', 'No se pudo guardar el nombre del dispositivo', e);
  }
}

/** Registra en el servidor el código de recuperación de este móvil, si aún no lo está. */
async function registerRecoveryCode() {
  const me = getMe(db);
  if (!me || isExtraDevice()) return;
  const code = await ensureRecoveryCode();
  if ((await recoveryRegisteredFor()) !== me.id) {
    await setRecovery(me.id, code);
    await markRecoveryRegistered(me.id);
  }
  saveCodeCopy(code, me.id);
}

/** Registra en el servidor las personas sin móvil añadidas en este móvil (espec. HU6.7). */
async function registerOfflineMembers() {
  const pending = pendingOfflineIds(db);
  const household = getHousehold(db);
  if (pending.length === 0 || !household) return;
  for (const id of pending) {
    const [row] = db.all(sql`SELECT * FROM members WHERE id = ${id}`) as Record<string, unknown>[];
    if (row && !row.deleted_at) {
      await addOfflineMemberOnServer(household.id, {
        id: row.id,
        name: row.name,
        color: row.color,
        created_at: row.created_at,
        updated_at: row.updated_at,
      });
    }
    setPendingOfflineIds(
      db,
      pendingOfflineIds(db).filter((x) => x !== id),
    );
  }
}

/** Ya se intentó reconectar en esta sesión de la app (el servidor limita los intentos). */
let reconnectTried = false;

/**
 * Los datos del hogar están en el móvil, pero la sesión es otra: se reinstaló la app (y Android
 * devolvió la copia de seguridad) o se pasó a un móvil nuevo. Recupera el hogar con el código
 * guardado; si no lo hay o no vale, lo dice para recuperarlo a mano.
 */
async function reconnectInstall(meId: string, userId: string) {
  const secureFor = await recoveryRegisteredFor();
  const code = reconnectCode(
    meId,
    secureFor ? { code: await ensureRecoveryCode(), member: secureFor } : null,
    getLocal(db, CODE_COPY_KEY),
  );
  const lost = new Error(
    'No perteneces a este hogar desde este móvil (¿se reinstaló la app?). Recupéralo con tu código.',
  );
  if (!code || reconnectTried) throw lost;
  reconnectTried = true;
  const found = await recover(code);
  if (!found) {
    log.warn('sync', 'Reinstalación: el código guardado ya no vale');
    throw lost;
  }
  log.info('sync', 'Reinstalación: hogar recuperado solo con el código guardado');
  resetLocalData(db);
  await syncOnce(db, supabaseTransport, userId, { householdId: found.household_id });
  await setRecoveryCode(code, found.member_id);
  saveCodeCopy(code, found.member_id);
}

/**
 * Recupera el hogar en este móvil con el código (espec. HU1.3). Lo que hubiera en el
 * móvil se sustituye; el móvil anterior pierde el acceso.
 */
export async function recoverHousehold(code: string): Promise<void> {
  if (!(await tryRecoverHousehold(code))) throw new Error('El código no es válido');
}

/** Como recoverHousehold, pero devuelve false (sin tocar nada) si el servidor no conoce el código. */
export async function tryRecoverHousehold(code: string): Promise<boolean> {
  if (running) await running;
  setStatus({ phase: 'syncing' });
  try {
    const userId = await ensureUserId();
    const found = await recover(code);
    if (!found) {
      loadSyncStatus();
      return false;
    }
    resetLocalData(db);
    setLocal(db, RELINK_KEY, null);
    setLocal(db, EXTRA_DEVICE_KEY, null);
    await syncOnce(db, supabaseTransport, userId, { householdId: found.household_id });
    await setRecoveryCode(code, found.member_id);
    saveCodeCopy(code, found.member_id);
    const saved = getSyncState(db);
    setStatus({ phase: 'idle', error: null, lastSyncAt: saved.lastSyncAt, pending: 0 });
    return true;
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    log.error('sync', 'Error al recuperar o unirse a un hogar', e);
    setStatus({ phase: 'error', error: message });
    throw e;
  }
}

/** Crea una invitación para este hogar (válida 48 h, de un solo uso). */
export async function inviteToHousehold(memberId: string | null = null): Promise<string> {
  const household = getHousehold(db);
  if (!household) throw new Error('No hay hogar');
  // El hogar tiene que existir en el servidor antes de invitar.
  await syncNow();
  if (getSyncState(db).lastError) throw new Error(getSyncState(db).lastError!);
  return createInvite(household.id, memberId);
}

/**
 * Se une al hogar de una invitación. Lo que hubiera en este móvil se borra: se
 * sustituye por el hogar compartido.
 */
export async function joinHousehold(
  token: string,
  name: string,
  opts: { device?: boolean } = {},
): Promise<void> {
  if (running) await running;
  setStatus({ phase: 'syncing' });
  try {
    const userId = await ensureUserId();
    const now = new Date().toISOString();
    const householdId = await acceptInvite(token, {
      id: newId(),
      name: opts.device ? '' : name.trim(),
      color: MEMBER_COLORS[0],
      created_at: now,
      updated_at: now,
      // Otro dispositivo de la misma persona (0.111): el servidor lo apunta con su nombre.
      label: deviceLabel(),
    });
    // El servidor decide el tipo de invitación; se pregunta por si el código se pegó sin enlace.
    const extra = await myDevices(householdId)
      .then((list) => list.some((d) => d.this && !d.main))
      .catch(() => opts.device === true);
    // Copia restaurada de este mismo hogar (D3): lo que solo tenía la copia se añade después.
    const restored: Snapshot | null =
      getLocal(db, RELINK_KEY) === 'existe' && getHousehold(db)?.id === householdId
        ? exportSnapshot(db, new Date())
        : null;
    resetLocalData(db);
    setLocal(db, RELINK_KEY, null);
    setLocal(db, EXTRA_DEVICE_KEY, extra ? '1' : null);
    // Persona nueva (o la misma en otro móvil): código nuevo, que se registra al sincronizar.
    // Otro dispositivo de la misma persona: ni código nuevo ni color nuevo.
    if (!extra) await newRecoveryCode();
    await syncOnce(db, supabaseTransport, userId, { householdId });
    if (!extra) pickDistinctColor();
    if (restored) {
      const added = mergeSnapshot(db, restored, householdId);
      log.info(
        'sync',
        `Copia restaurada: ${added} filas que solo tenía la copia se añaden al hogar`,
      );
    }
    await syncOnce(db, supabaseTransport, userId);
    await registerRecoveryCode();
    const saved = getSyncState(db);
    setStatus({ phase: 'idle', error: null, lastSyncAt: saved.lastSyncAt, pending: 0 });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    log.error('sync', 'Error al recuperar o unirse a un hogar', e);
    setStatus({ phase: 'error', error: message });
    throw e;
  }
}

/** Si mi color coincide con el de otra persona, cojo uno libre. */
function pickDistinctColor() {
  const me = getMe(db);
  if (!me) return;
  const taken = new Set(
    db
      .select()
      .from(members)
      .all()
      .filter((m) => m.id !== me.id && !m.deletedAt)
      .map((m) => m.color),
  );
  if (!taken.has(me.color)) return;
  const free = MEMBER_COLORS.find((c) => !taken.has(c));
  if (!free) return;
  db.update(members)
    .set({ color: free, updatedAt: new Date().toISOString() })
    .where(eq(members.id, me.id))
    .run();
}

/** «Tus dispositivos» (0.111, MD1): los de esta persona, el principal primero. */
export async function listMyDevices(): Promise<Device[]> {
  const household = getHousehold(db);
  if (!household) return [];
  const list = await myDevices(household.id);
  // Si otro dispositivo quitó el principal desde aquí, este ya es el principal: vuelve a
  // tener el código de recuperación.
  if (isExtraDevice() && list.some((d) => d.this && d.main)) {
    setLocal(db, EXTRA_DEVICE_KEY, null);
    void syncNow();
  }
  return list;
}

/** Invitación para añadir otro dispositivo (10 minutos, de un solo uso). */
export async function inviteMyDevice(): Promise<string> {
  const household = getHousehold(db);
  if (!household) throw new Error('No hay hogar');
  await syncNow();
  if (getSyncState(db).lastError) throw new Error(getSyncState(db).lastError!);
  return createDeviceInvite(household.id);
}

/** Quita un dispositivo propio; si es el principal, este pasa a serlo. */
export async function removeMyDevice(device: Device): Promise<void> {
  const household = getHousehold(db);
  if (!household) return;
  await removeDevice(household.id, device.id);
  if (device.main) {
    setLocal(db, EXTRA_DEVICE_KEY, null);
    void syncNow();
  }
}
