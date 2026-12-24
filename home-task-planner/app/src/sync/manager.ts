import { eq, sql } from 'drizzle-orm';
import Constants from 'expo-constants';
import { useSyncExternalStore } from 'react';

import { db } from '@/db/client';
import { MEMBER_COLORS, pendingOfflineIds, setPendingOfflineIds } from '@/db/offline';
import { getLocal, setLocal } from '@/db/personalRepo';
import { getHousehold, getMe } from '@/db/repo';
import { members } from '@/db/schema';
import { expireRequests } from '@/db/requests';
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
  createInvite,
  ensureUserId,
  recover,
  registerHousehold,
  serverSchemaStatus,
  setRecovery,
  supabaseTransport,
  syncConfigured,
} from './supabase';
import { notifyOthers, registerPushToken } from './push';
import { flushFeedback, hasQueuedFeedback } from '@/lib/feedback';
import { refreshNotice } from '@/lib/privacy';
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
    await connectHousehold(userId);
    await registerOfflineMembers();
    const pushed = pendingChanges(db) > 0;
    await syncOnce(db, supabaseTransport, userId);
    await registerRecoveryCode();
    // Lo bajado puede traer tareas o personas nuevas: se asignan y se suben.
    const now = new Date();
    // Peticiones sin respuesta en 24 h: la tarea queda pendiente del hogar.
    const expired = expireRequests(db, now);
    let changed = pushed;
    if (assignPending(db, toISODate(now), now) + expired > 0) {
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

/** Registra en el servidor el código de recuperación de este móvil, si aún no lo está. */
async function registerRecoveryCode() {
  const me = getMe(db);
  if (!me) return;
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
export async function joinHousehold(token: string, name: string): Promise<void> {
  if (running) await running;
  setStatus({ phase: 'syncing' });
  try {
    const userId = await ensureUserId();
    const now = new Date().toISOString();
    const householdId = await acceptInvite(token, {
      id: newId(),
      name: name.trim(),
      color: MEMBER_COLORS[0],
      created_at: now,
      updated_at: now,
    });
    resetLocalData(db);
    // Persona nueva (o la misma en otro móvil): código nuevo, que se registra al sincronizar.
    await newRecoveryCode();
    await syncOnce(db, supabaseTransport, userId, { householdId });
    pickDistinctColor();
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
