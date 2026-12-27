import type { RequestStatus } from './requests';

/** Días que se ven las novedades ya resueltas en la bandeja. */
export const INBOX_DAYS = 14;

export type InboxRequest = {
  id: string;
  taskId: string;
  fromMemberId: string;
  toMemberId: string;
  status: RequestStatus;
  createdAt: string;
  respondedAt: string | null;
};

export type Inbox<R extends InboxRequest> = {
  /** Me piden y esperan mi respuesta. */
  incoming: R[];
  /** He pedido y aún no responden. */
  outgoing: R[];
  /** Respuestas a lo que pedí (aceptada, rechazada, caducada), las más nuevas primero. */
  updates: R[];
  /** Lo que merece el indicador: lo que me piden y las respuestas aún no vistas. */
  unseen: number;
};

/** Respuestas a lo que pedí y, desde la 0.83, «La hago yo» de otra persona en una tarea mía. */
const RESPONSES: RequestStatus[] = ['accepted', 'declined', 'expired', 'taken'];

/** Bandeja de peticiones y avisos de una persona (espec. HU6.5). */
export function buildInbox<R extends InboxRequest>(
  requests: R[],
  meId: string,
  now: Date,
  seenAt: string | null,
): Inbox<R> {
  const since = new Date(now.getTime() - INBOX_DAYS * 86_400_000).toISOString();
  const incoming = requests.filter((r) => r.status === 'open' && r.toMemberId === meId);
  const outgoing = requests.filter((r) => r.status === 'open' && r.fromMemberId === meId);
  const updates = requests
    .filter(
      (r) =>
        r.fromMemberId === meId &&
        RESPONSES.includes(r.status) &&
        r.respondedAt !== null &&
        r.respondedAt >= since,
    )
    .sort((a, b) => (b.respondedAt ?? '').localeCompare(a.respondedAt ?? ''));
  const unseenUpdates = updates.filter((r) => !seenAt || (r.respondedAt ?? '') > seenAt).length;
  return { incoming, outgoing, updates, unseen: incoming.length + unseenUpdates };
}

/** Clave de un aviso: una petición genera uno al llegar y otro al responderse. */
export const noticeKey = (r: InboxRequest) => `${r.id}:${r.status}`;

/**
 * Lo que aún no se ha avisado con una notificación: peticiones que me llegan y respuestas
 * a las mías. Sin registro previo (`notified` null) no se avisa nada: lo antiguo no suena.
 */
export function newNotices<R extends InboxRequest>(
  inbox: Pick<Inbox<R>, 'incoming' | 'updates'>,
  notified: Set<string> | null,
): R[] {
  if (!notified) return [];
  return [...inbox.incoming, ...inbox.updates].filter((r) => !notified.has(noticeKey(r)));
}

/**
 * «La hago yo» vigente en una tarea (0.83): el aviso de quien la cogió, si sigue siendo suya y no
 * se ha hecho desde entonces. Para «la haces por Luis» y «Devolver a Luis».
 */
export function activeTaken<R extends InboxRequest & { deletedAt?: string | null }>(
  requests: R[],
  task: {
    id: string;
    assignedMemberId: string | null;
    doneTodayId: string | null;
    lastDone: string | null;
  },
): R | null {
  if (task.doneTodayId || !task.assignedMemberId) return null;
  return (
    requests.find(
      (r) =>
        r.status === 'taken' &&
        !r.deletedAt &&
        r.taskId === task.id &&
        r.toMemberId === task.assignedMemberId &&
        (!task.lastDone || r.createdAt.slice(0, 10) > task.lastDone),
    ) ?? null
  );
}
