import { asc, isNull } from 'drizzle-orm';

import { householdSettings, members } from './schema';
import type { Db } from './types';
import { getHousehold } from './repo';

/**
 * Admins del hogar. Quien lo creó (la persona más antigua) es siempre admin y elige a otros.
 * La lista elegida va en household_settings.admin_member_ids y se sincroniza; el servidor solo
 * acepta cambios de esa lista si los sube quien creó el hogar.
 */
export function ownerMemberId(db: Db): string | null {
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

/** Lee la lista guardada; ignora lo que no sea una lista de textos. */
export function parseAdminIds(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

/** Ids de las personas admin que siguen en el hogar; la primera es quien lo creó. */
export function adminIds(db: Db): string[] {
  const owner = ownerMemberId(db);
  if (!owner) return [];
  const active = new Set(
    db
      .select({ id: members.id })
      .from(members)
      .where(isNull(members.deletedAt))
      .all()
      .map((m) => m.id),
  );
  const chosen = parseAdminIds(db.select().from(householdSettings).get()?.adminMemberIds);
  return [owner, ...chosen.filter((id) => id !== owner && active.has(id))];
}

function myId(db: Db): string | null {
  return (
    db
      .select({ id: members.id, isMe: members.isMe })
      .from(members)
      .where(isNull(members.deletedAt))
      .all()
      .find((m) => m.isMe)?.id ?? null
  );
}

export function isAdmin(db: Db): boolean {
  const me = myId(db);
  return !!me && adminIds(db).includes(me);
}

/**
 * Quién puede sacar a otra persona o pasarla a un móvil nuevo (0.58, igual que el servidor):
 * un admin, y nunca a quien creó el hogar (si no, otra persona pasaría a ser la dueña).
 */
export function canManageMember(p: {
  meId: string;
  targetId: string;
  ownerId: string | null;
  admin: boolean;
}): boolean {
  return p.targetId !== p.meId && p.admin && p.targetId !== p.ownerId;
}

/** Solo quien creó el hogar elige admins. */
export function isOwner(db: Db): boolean {
  const me = myId(db);
  return !!me && ownerMemberId(db) === me;
}

/** Hace (o deja de hacer) admin a una persona. Solo lo puede hacer quien creó el hogar. */
export function setAdmin(db: Db, memberId: string, admin: boolean, now: Date) {
  if (!isOwner(db)) throw new Error('Solo quien creó el hogar elige admins');
  const household = getHousehold(db);
  if (!household) throw new Error('No hay hogar');
  const owner = ownerMemberId(db);
  const current = adminIds(db).filter((id) => id !== owner && id !== memberId);
  const next = JSON.stringify(admin && memberId !== owner ? [...current, memberId] : current);
  const iso = now.toISOString();
  db.insert(householdSettings)
    .values({
      id: household.id,
      householdId: household.id,
      adminMemberIds: next,
      createdAt: iso,
      updatedAt: iso,
    })
    .onConflictDoUpdate({
      target: householdSettings.id,
      set: { adminMemberIds: next, updatedAt: iso },
    })
    .run();
}
