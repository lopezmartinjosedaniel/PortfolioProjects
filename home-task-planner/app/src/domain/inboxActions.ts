import { INBOX_DAYS } from './inbox';

/**
 * Archivar, aplazar y eliminar avisos de «Peticiones y avisos» (0.78, lienzo de UX 16). Se
 * guarda solo en este móvil (NT7): responder o retirar una petición sí se sincroniza, como antes.
 */
export type NoticeAction = 'archive' | 'snooze' | 'delete';

/** De qué sección es cada aviso: novedades, me piden, he pedido y pendientes del hogar. */
export type NoticeKind = 'nov' | 'pide' | 'pedido' | 'hogar';

export type NoticeMark = { action: NoticeAction; at: string; until?: string };
export type NoticeMarks = Record<string, NoticeMark>;

export const INBOX_ACTIONS_KEY = 'inbox.actions';

/** Clave de un aviso: cambia si cambia su estado, para que lo nuevo vuelva a salir. */
export const requestNoticeKey = (id: string, status: string) => `r:${id}:${status}`;
/** Una pendiente del hogar: por tarea y día, así la siguiente vez vuelve a salir. */
export const householdNoticeKey = (taskId: string, due: string) => `h:${taskId}:${due}`;

export function parseMarks(value: string | null | undefined): NoticeMarks {
  if (!value) return {};
  try {
    const raw = JSON.parse(value) as unknown;
    return raw && typeof raw === 'object' ? (raw as NoticeMarks) : {};
  } catch {
    return {};
  }
}

/**
 * Qué se puede hacer con cada tipo (NT5): lo que te piden hay que responderlo (no se archiva);
 * una pendiente del hogar es una tarea (no se elimina, solo se quita de esta pantalla).
 */
export function allowed(kind: NoticeKind, action: NoticeAction): boolean {
  if (action === 'archive') return kind !== 'pide';
  if (action === 'delete') return kind !== 'hogar';
  return true;
}

/** Eliminar lo que te piden es responder «No puedo»; eliminar lo que pediste, retirarlo. */
export function deleteMeans(kind: NoticeKind): 'decline' | 'cancel' | null {
  return kind === 'pide' ? 'decline' : kind === 'pedido' ? 'cancel' : null;
}

export type Visibility = 'live' | 'archived' | 'hidden';

/** Cómo se ve un aviso: en la lista, en «Archivados» o en ninguna parte (aplazado o eliminado). */
export function visibility(marks: NoticeMarks, key: string, now: Date): Visibility {
  const m = marks[key];
  if (!m) return 'live';
  if (m.action === 'archive') return 'archived';
  if (m.action === 'delete') return 'hidden';
  return m.until && m.until > now.toISOString() ? 'hidden' : 'live';
}

/** Lo aplazado que ya ha vuelto y aún no se ha visto: suma en la campana (NT3). */
export function returnedSince(
  marks: NoticeMarks,
  keys: string[],
  now: Date,
  seenAt: string | null,
) {
  const nowIso = now.toISOString();
  return keys.filter((k) => {
    const m = marks[k];
    return (
      m?.action === 'snooze' && !!m.until && m.until <= nowIso && (!seenAt || m.until > seenAt)
    );
  }).length;
}

/** Marca varios avisos a la vez. */
export function mark(
  marks: NoticeMarks,
  keys: string[],
  action: NoticeAction,
  now: Date,
  until?: Date,
): NoticeMarks {
  const next = { ...marks };
  for (const k of keys)
    next[k] = { action, at: now.toISOString(), ...(until ? { until: until.toISOString() } : {}) };
  return next;
}

/** «Devolver» uno archivado (o deshacer): vuelve a la lista como estaba. */
export function unmark(marks: NoticeMarks, keys: string[]): NoticeMarks {
  const next = { ...marks };
  for (const k of keys) delete next[k];
  return next;
}

/**
 * Limpieza: lo archivado o eliminado hace más de 14 días se olvida (NT4), igual que las
 * novedades; lo aplazado que ya volvió también. Así el ajuste no crece sin fin.
 */
export function prune(marks: NoticeMarks, now: Date): NoticeMarks {
  const limit = new Date(now.getTime() - INBOX_DAYS * 86_400_000).toISOString();
  const nowIso = now.toISOString();
  const next: NoticeMarks = {};
  for (const [k, m] of Object.entries(marks)) {
    if (m.action === 'snooze' && m.until && m.until <= limit) continue;
    if (m.action !== 'snooze' && m.at < limit) continue;
    if (m.action === 'snooze' && m.until && m.until <= nowIso && m.at < limit) continue;
    next[k] = m;
  }
  return next;
}

export type SnoozeOption = { label: string; until: Date };

const at = (base: Date, days: number, hour: number) => {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d;
};

/**
 * Hasta cuándo se puede aplazar (NT3): en 1 hora, esta tarde a las 18:00 (si aún no son las 17),
 * mañana a las 9:00 y el lunes a las 9:00 (si el lunes no es mañana). Con `cap` (lo que caduca
 * una petición), ninguna pasa de una hora antes de caducar.
 */
export function snoozeOptions(now: Date, cap?: Date): SnoozeOption[] {
  const out: SnoozeOption[] = [{ label: 'En 1 hora', until: new Date(now.getTime() + 3600_000) }];
  if (now.getHours() < 17) out.push({ label: 'Esta tarde', until: at(now, 0, 18) });
  out.push({ label: 'Mañana', until: at(now, 1, 9) });
  const toMonday = (8 - now.getDay()) % 7 || 7;
  if (toMonday > 1) out.push({ label: 'El lunes', until: at(now, toMonday, 9) });
  if (!cap) return out;
  const latest = new Date(Math.max(now.getTime() + 60_000, cap.getTime() - 3600_000));
  const capped = out.map((o) => (o.until > latest ? { ...o, until: latest } : o));
  // Si varias quedan en el mismo momento, solo la primera.
  return capped.filter((o, i) => capped.findIndex((x) => +x.until === +o.until) === i);
}
