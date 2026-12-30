/**
 * Mensajes del hogar (0.104, lienzo de UX 43, CH0–CH10). Un hilo por hogar para hablar de las
 * tareas y del reparto sin darse el teléfono. Todo es opcional: está apagado hasta que quien
 * administra lo enciende, y cada persona puede silenciarlo u ocultar la pestaña.
 * Lógica pura: sin base de datos ni React.
 */

/** Largo máximo de un mensaje (CH3). */
export const MESSAGE_MAX = 500;
/** Plazos de borrado que puede elegir quien administra (CH6). */
export const CHAT_DAYS = [30, 90, 365] as const;
export type ChatDays = (typeof CHAT_DAYS)[number];
export const DEFAULT_CHAT_DAYS: ChatDays = 90;

/** Última vez que esta persona abrió los mensajes (ISO). */
export const CHAT_SEEN_KEY = 'mensajes.vistos';
/** Hasta qué mensaje (created_at) se ha avisado en este móvil. */
export const CHAT_NOTIFIED_KEY = 'mensajes.avisados';
/** Avisos de mensajes en este móvil (CH5): 'all' (por defecto), 'mine' u 'off'. */
export const CHAT_NOTICES_KEY = 'avisos.mensajes';
/** 'hidden' = la pestaña «Mensajes» no se ve en este móvil (CH0). */
export const CHAT_TAB_KEY = 'mensajes.pestana';

export type ChatNotices = 'all' | 'mine' | 'off';

export function parseChatNotices(raw: string | null | undefined): ChatNotices {
  return raw === 'mine' || raw === 'off' ? raw : 'all';
}

export function parseChatDays(raw: unknown): ChatDays | null {
  return CHAT_DAYS.find((d) => d === raw) ?? null;
}

export type ChatMessage = {
  id: string;
  memberId: string;
  body: string;
  taskId: string | null;
  createdAt: string;
  deletedAt: string | null;
  deletedBy: string | null;
};

/** El texto listo para guardar, o un error si está vacío o es demasiado largo. */
export function cleanBody(text: string): string {
  const body = text.replace(/\r\n?/g, '\n').trim();
  if (!body) throw new Error('Escribe algo antes de enviar');
  if (body.length > MESSAGE_MAX) {
    throw new RangeError(`Como mucho, ${MESSAGE_MAX} caracteres`);
  }
  return body;
}

/** Lo que se lee en un mensaje borrado (CH8). */
export function deletedLabel(m: Pick<ChatMessage, 'memberId' | 'deletedBy'>): string {
  return m.deletedBy && m.deletedBy !== m.memberId
    ? 'Mensaje oculto por quien administra'
    : 'Mensaje borrado';
}

/** Nombre de quien escribe: el del hogar o, si ya no está, «Persona que salió» (CH7). */
export function authorName(member: { name: string; deletedAt: string | null } | undefined) {
  return !member || member.deletedAt ? 'Persona que salió' : member.name;
}

/** Mensajes de otras personas, sin borrar, después de `seenAt`. */
export function unreadMessages<M extends ChatMessage>(
  list: M[],
  meId: string,
  seenAt: string | null,
): M[] {
  return list.filter(
    (m) => !m.deletedAt && m.memberId !== meId && (!seenAt || m.createdAt > seenAt),
  );
}

const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es');

/** ¿Nombra el mensaje a esta persona? (su nombre como palabra, con o sin «@»). */
export function mentions(body: string, name: string): boolean {
  const n = normalize(name.trim());
  if (n.length < 2) return false;
  const text = normalize(body);
  const escaped = n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^\\p{L}\\p{N}])@?${escaped}($|[^\\p{L}\\p{N}])`, 'u').test(text);
}

/**
 * ¿Se avisa de este mensaje? Con «Solo si me nombran o es de lo mío» (CH5), solo si nombra a
 * la persona o habla de una tarea suya.
 */
export function wantsNotice(
  m: Pick<ChatMessage, 'body' | 'taskId'>,
  mode: ChatNotices,
  me: { name: string; taskIds: ReadonlySet<string> },
): boolean {
  if (mode === 'off') return false;
  if (mode === 'all') return true;
  return mentions(m.body, me.name) || (m.taskId !== null && me.taskIds.has(m.taskId));
}

/**
 * Si `now` cae en las horas de sueño de la persona (dormir → despertar, en minutos del día),
 * la hora a la que ya se puede avisar; si no, null (CH5: nunca avisar mientras duerme).
 */
export function quietUntil(
  now: Date,
  wakeMinutes: number | null | undefined,
  sleepMinutes: number | null | undefined,
): Date | null {
  if (wakeMinutes == null || sleepMinutes == null || wakeMinutes === sleepMinutes) return null;
  const minute = now.getHours() * 60 + now.getMinutes();
  const asleep =
    sleepMinutes > wakeMinutes
      ? minute >= sleepMinutes || minute < wakeMinutes
      : minute >= sleepMinutes && minute < wakeMinutes;
  if (!asleep) return null;
  const wake = new Date(now);
  wake.setHours(Math.floor(wakeMinutes / 60), wakeMinutes % 60, 0, 0);
  if (wake <= now) wake.setDate(wake.getDate() + 1);
  return wake;
}

/** Un solo aviso para todo lo nuevo (CH5, agrupados). */
export function noticeText(
  fresh: Pick<ChatMessage, 'memberId' | 'body'>[],
  nameOf: (id: string) => string,
): { title: string; body: string } {
  if (fresh.length === 1) {
    const m = fresh[0];
    const body = m.body.length > 120 ? `${m.body.slice(0, 117)}…` : m.body;
    return { title: `${nameOf(m.memberId)} en el hogar`, body };
  }
  const who = [...new Set(fresh.map((m) => nameOf(m.memberId)))];
  const names =
    who.length <= 3 ? who.join(', ') : `${who.slice(0, 2).join(', ')} y ${who.length - 2} más`;
  return { title: `${fresh.length} mensajes nuevos del hogar`, body: names };
}
