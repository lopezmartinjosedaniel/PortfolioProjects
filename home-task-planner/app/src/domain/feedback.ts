/** Buzón de sugerencias (espec. HU14.9). */

export type FeedbackKind = 'idea' | 'fallo' | 'otra';

export const FEEDBACK_KINDS: { value: FeedbackKind; label: string }[] = [
  { value: 'idea', label: 'Idea' },
  { value: 'fallo', label: 'Algo no funciona' },
  { value: 'otra', label: 'Otra cosa' },
];

export const MAX_FEEDBACK = 2000;
export const MAX_CONTACT = 200;

export type FeedbackDraft = {
  /** Id del móvil: reintentar no la duplica en el servidor. */
  clientId: string;
  householdId: string;
  kind: FeedbackKind;
  body: string;
  contact: string | null;
  tech: Record<string, unknown> | null;
  /** Reportar un error (0.100): campos estructurados; null en las sugerencias. */
  report?: Record<string, unknown> | null;
};

/** Lo que se puede enviar; null si el texto está vacío. Recorta lo que sobra. */
export function cleanFeedback(
  draft: Omit<FeedbackDraft, 'body' | 'contact'> & { body: string; contact: string },
): FeedbackDraft | null {
  const body = draft.body.trim().slice(0, MAX_FEEDBACK);
  if (!body) return null;
  const contact = draft.contact.trim().slice(0, MAX_CONTACT);
  return { ...draft, body, contact: contact || null, report: draft.report ?? null };
}

/**
 * Datos técnicos: versión, Android y modelo, y los últimos errores del registro, solo su
 * origen y su mensaje corto (sin el detalle, que puede llevar datos del hogar).
 */
export function techInfo(input: {
  app: string;
  android: string | number;
  model: string;
  errors: { at: string; source: string; message: string }[];
}): Record<string, unknown> {
  return {
    app: input.app,
    android: String(input.android),
    modelo: input.model,
    errores: input.errors
      .slice(0, 5)
      .map((e) => `${e.at.slice(0, 16)} ${e.source}: ${e.message.split('\n')[0].slice(0, 120)}`),
  };
}

/** Cola de envío guardada en el móvil (JSON). Lo que no se entiende se descarta. */
export function parseQueue(raw: string | null): FeedbackDraft[] {
  if (!raw) return [];
  try {
    const list = JSON.parse(raw) as unknown;
    return Array.isArray(list)
      ? list.filter(
          (d): d is FeedbackDraft =>
            !!d && typeof d === 'object' && typeof d.clientId === 'string' && !!d.body,
        )
      : [];
  } catch {
    return [];
  }
}

/** El servidor dice que ya van 5 hoy: no se reintenta. */
export const isRateLimited = (message: string) => /5 sugerencias hoy/.test(message);
