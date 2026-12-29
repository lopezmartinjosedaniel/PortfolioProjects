import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { db } from '@/db/client';
import { getLocal, setLocal } from '@/db/personalRepo';
import { appLog } from '@/db/schema';
import {
  cleanFeedback,
  isRateLimited,
  parseQueue,
  techInfo,
  type FeedbackDraft,
  type FeedbackKind,
} from '@/domain/feedback';
import { newId } from '@/lib/id';
import { screenTrail } from '@/lib/screenTrail';
import { log } from '@/lib/log';
import { invokeFeedbackEmail, saveFeedback, syncConfigured } from '@/sync/supabase';
import { desc, eq } from 'drizzle-orm';

/**
 * Envío de sugerencias (HU14.9): se guardan primero en una cola del móvil, así que sin conexión
 * no se pierden; se envían al momento y, si no se puede, tras la siguiente sincronización.
 */
const QUEUE_KEY = 'sugerencias.cola';

export const feedbackAvailable = syncConfigured;

/** Lo que se adjunta siempre al reportar un error (RE3): versión, sistema y modelo. */
export function deviceBasics(): { app: string; os: string; model: string; platform: string } {
  const c = (Platform.constants ?? {}) as { Brand?: string; Model?: string; Release?: string };
  return {
    app: Constants.expoConfig?.version ?? '?',
    os: String(c.Release ?? Platform.Version),
    model: [c.Brand, c.Model].filter(Boolean).join(' ') || '?',
    platform: Platform.OS,
  };
}

/** Datos técnicos de este móvil para adjuntar (lo que se ve antes de enviar). */
export function currentTechInfo() {
  const errors = db
    .select({ at: appLog.at, source: appLog.source, message: appLog.message })
    .from(appLog)
    .where(eq(appLog.level, 'error'))
    .orderBy(desc(appLog.id))
    .limit(5)
    .all();
  const c = (Platform.constants ?? {}) as { Brand?: string; Model?: string };
  return techInfo({
    app: Constants.expoConfig?.version ?? '?',
    android: Platform.Version,
    model: [c.Brand, c.Model].filter(Boolean).join(' ') || '?',
    errors,
  });
}

function queue(): FeedbackDraft[] {
  return parseQueue(getLocal(db, QUEUE_KEY));
}

function saveQueue(list: FeedbackDraft[]) {
  setLocal(db, QUEUE_KEY, list.length ? JSON.stringify(list) : null);
}

export type SendResult = 'sent' | 'queued' | { error: string };

let flushing: Promise<SendResult> | null = null;

/** Envía lo que haya en la cola. Devuelve qué pasó con la última. */
export function flushFeedback(): Promise<SendResult> {
  if (!feedbackAvailable) return Promise.resolve('queued');
  flushing ??= (async (): Promise<SendResult> => {
    let result: SendResult = 'sent';
    for (const d of queue()) {
      try {
        const id = await saveFeedback(d);
        saveQueue(queue().filter((q) => q.clientId !== d.clientId));
        // El correo puede fallar (función sin desplegar…): la sugerencia ya está guardada.
        invokeFeedbackEmail(id).catch((e) =>
          log.warn('sugerencias', 'No se pudo mandar el correo de la sugerencia', e),
        );
        result = 'sent';
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        if (isRateLimited(message)) {
          saveQueue(queue().filter((q) => q.clientId !== d.clientId));
          result = { error: message };
        } else {
          log.warn('sugerencias', 'Sugerencia en cola, sin conexión', e);
          result = 'queued';
        }
      }
    }
    return result;
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

/** Guarda la sugerencia en la cola y la intenta enviar. */
export function sendFeedback(input: {
  householdId: string;
  kind: FeedbackKind;
  body: string;
  contact: string;
  withTech: boolean;
  /** Reportar un error (0.100): campos estructurados, se guardan aparte en el servidor. */
  report?: Record<string, unknown> | null;
}): Promise<SendResult> {
  const tech = input.withTech ? currentTechInfo() : null;
  const draft = cleanFeedback({
    clientId: newId(),
    householdId: input.householdId,
    kind: input.kind,
    body: input.body,
    contact: input.contact,
    tech: tech && input.report ? { ...tech, pantallas: screenTrail() } : tech,
    report: input.report ?? null,
  });
  if (!draft) return Promise.resolve({ error: 'Escribe algo antes de enviar.' });
  saveQueue([...queue(), draft]);
  return flushFeedback();
}

/** Hay sugerencias esperando (se reintentan tras sincronizar). */
export const hasQueuedFeedback = () => queue().length > 0;
