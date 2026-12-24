import 'react-native-url-polyfill/auto';
import 'expo-sqlite/localStorage/install';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import type { SyncRow, SyncTransport } from './engine';
import type { SchemaStatus } from './serverSchema';

/**
 * Conexión con Supabase. La URL y la clave pública se fijan al compilar el APK
 * (variables EXPO_PUBLIC_…, que la CI toma de las variables del repositorio).
 * Sin ellas la app funciona igual, solo que sin compartir el hogar.
 */
const url = projectUrl(process.env.EXPO_PUBLIC_SUPABASE_URL);
const rawKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();
// Nunca la clave de servicio (0.64): daría acceso total a la base de datos a quien abra el APK.
const anonKey = rawKey && isPublicKey(rawKey) ? rawKey : undefined;

/**
 * La clave es la pública de Supabase: un JWT con `role: anon` o una `sb_publishable_…`. Una
 * de servicio (`role: service_role` o `sb_secret_…`) se rechaza y la app queda sin compartir.
 */
export function isPublicKey(key: string): boolean {
  if (key.startsWith('sb_secret_')) return false;
  if (key.startsWith('sb_publishable_')) return true;
  const parts = key.split('.');
  if (parts.length !== 3) return false;
  try {
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))) as {
      role?: string;
    };
    return payload.role === 'anon';
  } catch {
    return false;
  }
}

/**
 * Deja solo `https://<proyecto>.supabase.co`: si se copió la URL con una ruta
 * (`/rest/v1/`) o con barra final, Supabase responde «Invalid path specified».
 */
export function projectUrl(raw: string | undefined): string | undefined {
  // Solo https (0.64): la sesión y los datos del hogar nunca viajan sin cifrar.
  const match = /^\s*(https:\/\/[^/\s?#]+)/i.exec(raw ?? '');
  return match ? match[1] : undefined;
}

export const syncConfigured = Boolean(url && anonKey);

export const supabase: SupabaseClient | null = syncConfigured
  ? createClient(url!, anonKey!, {
      auth: {
        storage: localStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;

if (supabase) {
  // Recomendado en React Native: refrescar la sesión solo con la app delante.
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

function client(): SupabaseClient {
  if (!supabase) throw new Error('La sincronización no está configurada en esta versión');
  return supabase;
}

/** Usuario anónimo de este móvil; lo crea la primera vez (sin email ni contraseña). */
export async function ensureUserId(): Promise<string> {
  const sb = client();
  const { data } = await sb.auth.getSession();
  if (data.session?.user) return data.session.user.id;
  const { data: signed, error } = await sb.auth.signInAnonymously();
  if (error || !signed.user) throw new Error(error?.message ?? 'No se pudo iniciar sesión');
  return signed.user.id;
}

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await client().rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

/** Qué migraciones tiene el servidor; null si es anterior a schema_status(). */
export async function serverSchemaStatus(): Promise<SchemaStatus> {
  const { data, error } = await client().rpc('schema_status', {});
  if (!error) return data as SchemaStatus;
  if (error.code === 'PGRST202' || /could not find the function/i.test(error.message)) return null;
  throw new Error(error.message);
}

export const supabaseTransport: SyncTransport = {
  push: async (rows: SyncRow[]) => {
    await rpc('sync_push', { p_rows: rows });
  },
  pull: async (householdId, cursor) => {
    const result = await rpc<{ rows: SyncRow[]; cursor: string | null }>('sync_pull', {
      p_household: householdId,
      p_cursor: cursor,
    });
    return { rows: result.rows ?? [], cursor: result.cursor ?? cursor };
  },
};

export function registerHousehold(household: object, member: object) {
  return rpc<null>('register_household', { p_household: household, p_member: member });
}

/** Invitación nueva; con `memberId`, de reingreso para esa persona (cambio de móvil). */
export function createInvite(householdId: string, memberId: string | null = null) {
  return rpc<string>('create_invite', { p_household: householdId, p_member: memberId });
}

export function setRecovery(memberId: string, code: string) {
  return rpc<null>('set_recovery', { p_member: memberId, p_code: code });
}

/** Añade en el servidor una persona sin móvil (solo admins; repetirlo no hace nada). */
export function addOfflineMemberOnServer(householdId: string, member: object) {
  return rpc<null>('add_offline_member', { p_household: householdId, p_member: member });
}

/** Guarda en el servidor el token de avisos push de este móvil. */
export function setPushToken(householdId: string, token: string) {
  return rpc<null>('set_push_token', { p_household: householdId, p_token: token });
}

/** Pide a la función «avisar» que despierte los móviles de las demás personas del hogar. */
export async function invokeNotifyOthers(householdId: string): Promise<void> {
  const { error } = await client().functions.invoke('avisar', {
    body: { household_id: householdId },
  });
  if (error) throw error;
}

/** Guarda una sugerencia en el servidor (HU14.9); devuelve su id. */
export function saveFeedback(d: {
  householdId: string;
  clientId: string;
  kind: string;
  body: string;
  contact: string | null;
  tech: object | null;
}) {
  return rpc<string>('send_feedback', {
    p_household: d.householdId,
    p_client_id: d.clientId,
    p_kind: d.kind,
    p_body: d.body,
    p_contact: d.contact,
    p_tech: d.tech,
  });
}

/** Pide a la función «sugerencia» que la mande por correo. */
export async function invokeFeedbackEmail(id: string): Promise<void> {
  const { error } = await client().functions.invoke('sugerencia', { body: { id } });
  if (error) throw error;
}

/** Recupera el hogar con un código; null si el código no vale. */
export function recover(code: string) {
  return rpc<{ household_id: string; member_id: string } | null>('recover', { p_code: code });
}

export function acceptInvite(token: string, member: object) {
  return rpc<string>('accept_invite', { p_token: token, p_member: member });
}

/** Escucha los avisos de cambios del hogar (Realtime). Devuelve cómo dejar de escuchar. */
export function listenHousehold(householdId: string, onChange: () => void): () => void {
  if (!supabase) return () => undefined;
  const channel = supabase
    .channel(`hogar-${householdId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'sync_events',
        filter: `household_id=eq.${householdId}`,
      },
      onChange,
    )
    .subscribe();
  return () => {
    supabase?.removeChannel(channel).catch(() => undefined);
  };
}

/** Borrar mis datos en el servidor (0.66): salgo de mis hogares y se borra mi usuario. */
export function forgetMeOnServer() {
  return rpc<null>('forget_me', {});
}

/** Borrar el hogar entero del servidor (solo quien lo creó). */
export function deleteHouseholdOnServer(householdId: string) {
  return rpc<null>('delete_household', { p_household: householdId });
}

/** Cierra la sesión anónima de este móvil (tras borrar sus datos). */
export async function signOutHere(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
}

export type ServerNotice = { id: string; title: string; body: string; url: string | null };

/** Aviso de incidente activo (0.66); null si no hay o el servidor aún no lo tiene. */
export async function fetchCurrentNotice(): Promise<ServerNotice | null> {
  const { data, error } = await client().rpc('current_notice', {});
  if (error) return null;
  return (data as ServerNotice | null) ?? null;
}
