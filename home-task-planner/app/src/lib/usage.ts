import { eq, isNull } from 'drizzle-orm';

import { localSettings, members } from '@/db/schema';
import type { Db } from '@/db/types';
import { toISODate } from '@/domain/dates';
import {
  cleanError,
  newSession,
  peopleBucket,
  QUEUE_MAX,
  shouldRotate,
  type UsageEventName,
} from '@/domain/usage';
import { newId } from '@/lib/id';

import { onLogEntry } from './log';

/**
 * Análisis de uso (0.70): cola de eventos anónimos en el móvil. Sin dependencias de red ni de
 * pantalla: `installUsage` recibe lo que necesita (versión, tema, envío), así la base de datos
 * puede apuntar «tarea hecha» sin arrastrar nada más. Sin permiso no se apunta nada, salvo los
 * pasos de la bienvenida, que esperan en el móvil a que se responda (y se borran si es que no).
 */
export const USAGE_CONSENT_KEY = 'uso.permiso';
const INSTALL_KEY = 'uso.instalacion';
const QUEUE_KEY = 'uso.cola';
const EARLY_KEY = 'uso.previo';
/** Antes de responder, solo esto (y como mucho 20). */
const EARLY_EVENTS: UsageEventName[] = [
  'bienvenida.paso1',
  'bienvenida.paso2',
  'bienvenida.paso3',
  'bienvenida.paso4',
  'bienvenida.paso5',
  'bienvenida.rapido',
  'hogar.creado',
  'hogar.unido',
  'tutorial.fin',
];

export type UsageEvent = {
  install_id: string;
  session_id: string;
  at: string;
  name: UsageEventName;
  screen?: string;
  detail?: string;
  app_version: string;
  os: number | null;
  theme: 'light' | 'dark' | 'black';
  big_font: boolean;
  people: '1' | '2' | '3+';
};

export type UsageDeps = {
  appVersion: string;
  os: number | null;
  theme: 'light' | 'dark' | 'black';
  bigFont: boolean;
  /** Envía un lote (record_usage); sin servidor, null. */
  send: ((events: UsageEvent[]) => Promise<unknown>) | null;
};

let sink: Db | null = null;
let deps: UsageDeps | null = null;
let session: { id: string; last: number | null } = { id: newId(), last: null };
let lastScreen: string | null = null;
let flushing = false;
/** Envíos fallidos seguidos: a los 3, la cola se descarta (un lote malo no la atasca). */
let failures = 0;

function getL(db: Db, key: string): string | null {
  return db.select().from(localSettings).where(eq(localSettings.key, key)).get()?.value ?? null;
}
function setL(db: Db, key: string, value: string | null) {
  if (value === null) {
    db.delete(localSettings).where(eq(localSettings.key, key)).run();
    return;
  }
  db.insert(localSettings)
    .values({ key, value })
    .onConflictDoUpdate({ target: localSettings.key, set: { value } })
    .run();
}

/** Empieza a medir y manda también los errores del registro. */
export function installUsage(db: Db, d: UsageDeps) {
  deps = d;
  if (sink) return;
  sink = db;
  onLogEntry((level, message) => {
    if (level === 'error') track('error', { detail: cleanError(message), screen: lastScreen });
  });
}

/** Para los tests. */
export function resetUsageForTests(db: Db | null, d: UsageDeps | null) {
  sink = db;
  deps = d;
  session = { id: newId(), last: null };
  lastScreen = null;
  failures = 0;
}

export function usageConsent(db: Db): 'si' | 'no' | null {
  const v = getL(db, USAGE_CONSENT_KEY);
  return v === 'si' || v === 'no' ? v : null;
}

/** Con permiso, lo apuntado antes pasa a la cola; sin él, se borra todo lo pendiente. */
export function setUsageConsent(db: Db, on: boolean) {
  setL(db, USAGE_CONSENT_KEY, on ? 'si' : 'no');
  if (on) {
    setL(db, QUEUE_KEY, JSON.stringify([...read(db, QUEUE_KEY), ...read(db, EARLY_KEY)]));
  } else {
    setL(db, QUEUE_KEY, null);
    setL(db, INSTALL_KEY, null);
  }
  setL(db, EARLY_KEY, null);
}

function installId(db: Db): string {
  const today = toISODate(new Date());
  try {
    const saved = JSON.parse(getL(db, INSTALL_KEY) ?? 'null') as {
      id: string;
      since: string;
    } | null;
    if (saved && !shouldRotate(saved.since, today)) return saved.id;
  } catch {
    // Se crea uno nuevo.
  }
  const id = newId();
  setL(db, INSTALL_KEY, JSON.stringify({ id, since: today }));
  return id;
}

function read(db: Db, key: string): UsageEvent[] {
  try {
    const q = JSON.parse(getL(db, key) ?? '[]') as unknown;
    return Array.isArray(q) ? (q as UsageEvent[]) : [];
  } catch {
    return [];
  }
}

/** Lo pendiente de enviar (para los tests y Privacidad). */
export function pendingUsage(db: Db): UsageEvent[] {
  return read(db, QUEUE_KEY);
}

/** Apunta un evento. Nunca rompe la app. */
export function track(
  name: UsageEventName,
  extra: { screen?: string | null; detail?: string } = {},
) {
  const db = sink;
  if (!db || !deps) return;
  try {
    const consent = usageConsent(db);
    if (consent === 'no') return;
    const early = consent === null;
    if (early && !EARLY_EVENTS.includes(name)) return;
    const now = Date.now();
    const people = db
      .select({ id: members.id })
      .from(members)
      .where(isNull(members.deletedAt))
      .all().length;
    const base = {
      install_id: installId(db),
      app_version: deps.appVersion,
      os: deps.os,
      theme: deps.theme,
      big_font: deps.bigFont,
      people: peopleBucket(people),
    };
    const events: UsageEvent[] = [];
    if (newSession(session.last, now)) {
      session = { id: newId(), last: now };
      events.push({
        ...base,
        session_id: session.id,
        at: new Date(now).toISOString(),
        name: 'sesion.inicio',
      });
    }
    session.last = now;
    events.push({
      ...base,
      session_id: session.id,
      at: new Date(now).toISOString(),
      name,
      ...(extra.screen ? { screen: extra.screen } : {}),
      ...(extra.detail ? { detail: extra.detail } : {}),
    });
    const key = early ? EARLY_KEY : QUEUE_KEY;
    const max = early ? 20 : QUEUE_MAX;
    setL(db, key, JSON.stringify([...read(db, key), ...events].slice(-max)));
  } catch {
    // Medir es lo último que puede fallar.
  }
}

/** Pantalla vista (una vez por cambio de pantalla). */
export function trackScreen(screen: string) {
  if (screen === lastScreen) return;
  lastScreen = screen;
  track('pantalla', { screen });
}

/** Envía lo pendiente (tras sincronizar y al salir de la app). */
export async function flushUsage(): Promise<number> {
  const db = sink;
  const send = deps?.send;
  if (!db || !send || flushing || usageConsent(db) !== 'si') return 0;
  const queue = read(db, QUEUE_KEY);
  if (queue.length === 0) return 0;
  flushing = true;
  try {
    let sent = 0;
    for (let i = 0; i < queue.length; i += 200) {
      const chunk = queue.slice(i, i + 200);
      // Un lote es de una sola instalación: si el id cambió, cada parte con el suyo.
      const byInstall = new Map<string, UsageEvent[]>();
      for (const e of chunk)
        byInstall.set(e.install_id, [...(byInstall.get(e.install_id) ?? []), e]);
      for (const part of byInstall.values()) await send(part);
      sent += chunk.length;
    }
    // Lo que llegó mientras se enviaba se queda para la próxima.
    setL(db, QUEUE_KEY, JSON.stringify(read(db, QUEUE_KEY).slice(sent)));
    failures = 0;
    return sent;
  } catch {
    failures += 1;
    if (failures >= 3) {
      failures = 0;
      setL(db, QUEUE_KEY, null);
    }
    return 0;
  } finally {
    flushing = false;
  }
}
