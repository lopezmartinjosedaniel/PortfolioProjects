/** Peticiones de hacer una tarea a otra persona (espec. HU6.5). */

export const REQUEST_TTL_HOURS = 24;

/** 'taken' (0.83): alguien cogió la tarea con «La hago yo»; de quien la tenía a quien la coge. */
export type RequestStatus =
  'open' | 'accepted' | 'declined' | 'expired' | 'cancelled' | 'closed' | 'taken';

export type RequestCandidate = {
  id: string;
  /** Minutos de lo que ya tiene asignado y pendiente. */
  remainingMinutes: number;
  /** Carga de los últimos 14 días, para desempatar. */
  load: number;
};

/**
 * A quién se pide: con dos personas, a la otra; con más, a la de menor carga restante
 * (en empate, la de menos carga en 14 días y después la primera en entrar).
 */
export function pickRequestTarget(fromId: string, candidates: RequestCandidate[]): string | null {
  const others = candidates.filter((c) => c.id !== fromId);
  if (others.length === 0) return null;
  if (others.length === 1) return others[0].id;
  return [...others].sort((a, b) => a.remainingMinutes - b.remainingMinutes || a.load - b.load)[0]
    .id;
}

export function expiresAt(now: Date): string {
  return new Date(now.getTime() + REQUEST_TTL_HOURS * 3600_000).toISOString();
}

export type RequestRecord = {
  fromMemberId: string;
  toMemberId: string;
  status: RequestStatus;
};

export type RequestStats = {
  /** Las que pidió. */
  sent: number;
  /** Las que le pidieron y aceptó, rechazó o dejó caducar. */
  accepted: number;
  declined: number;
  expired: number;
};

/** Peticiones por persona (sin las canceladas, las abiertas ni las cerradas al hacerse). */
export function requestStats(
  requests: RequestRecord[],
  memberIds: string[],
): Map<string, RequestStats> {
  const out = new Map(
    memberIds.map((id) => [id, { sent: 0, accepted: 0, declined: 0, expired: 0 }]),
  );
  for (const r of requests) {
    if (r.status === 'cancelled' || r.status === 'open' || r.status === 'closed') continue;
    const from = out.get(r.fromMemberId);
    if (from) from.sent++;
    const to = out.get(r.toMemberId);
    if (!to) continue;
    if (r.status === 'accepted') to.accepted++;
    else if (r.status === 'declined') to.declined++;
    else if (r.status === 'expired') to.expired++;
  }
  return out;
}
