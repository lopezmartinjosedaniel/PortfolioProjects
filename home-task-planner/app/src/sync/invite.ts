/** Enlace de invitación: hogarin://unirse?t=<token>. */
export function inviteLink(token: string): string {
  return `hogarin://unirse?t=${token}`;
}

/** Saca el token de un enlace, de un QR o de un código pegado tal cual. */
export function parseInvite(text: string): string | null {
  const trimmed = text.trim();
  const fromLink = /[?&]t=([0-9a-f]{32})\b/i.exec(trimmed);
  if (fromLink) return fromLink[1].toLowerCase();
  const bare = /^[0-9a-f]{32}$/i.exec(trimmed.replace(/[\s-]/g, ''));
  return bare ? bare[0].toLowerCase() : null;
}

/** El código en grupos de 4 para leerlo o dictarlo. */
export function formatInviteCode(token: string): string {
  return token.match(/.{1,4}/g)?.join(' ') ?? token;
}
