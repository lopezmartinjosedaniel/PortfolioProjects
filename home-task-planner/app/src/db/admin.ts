import { asc, isNull } from 'drizzle-orm';

import { members } from './schema';
import type { Db } from './types';

/**
 * Admin del hogar: quien lo creó (la persona más antigua). Solo esa persona entra en el modo
 * de prueba y en el registro. No hace falta nada en el servidor: todos los móviles lo deducen
 * igual de los datos sincronizados.
 */
export function adminMemberId(db: Db): string | null {
  return (
    db
      .select({ id: members.id })
      .from(members)
      .where(isNull(members.deletedAt))
      .orderBy(asc(members.createdAt), asc(members.id))
      .limit(1)
      .get()?.id ?? null
  );
}

export function isAdmin(db: Db): boolean {
  const me = db
    .select({ id: members.id, isMe: members.isMe })
    .from(members)
    .where(isNull(members.deletedAt))
    .all()
    .find((m) => m.isMe);
  return !!me && adminMemberId(db) === me.id;
}
