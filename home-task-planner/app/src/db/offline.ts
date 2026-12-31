import { eq, isNull } from 'drizzle-orm';

import { toISODate } from '@/domain/dates';
import { MEMBER_COLORS } from '@/domain/memberColors';
import { newId } from '@/lib/id';

import { isAdmin } from './admin';
import { getLocal, setLocal } from './personalRepo';
import { getHousehold } from './repo';
import { members, tasks } from './schema';
import { assignPending } from './sharing';
import type { Db } from './types';

/**
 * Personas sin móvil (espec. HU6.7): alguien del hogar que no usa la app. Un admin la añade y
 * gestiona desde su móvil sus tareas, su reparto y lo que hace. No tiene usuario: si algún día
 * quiere la app, una invitación de «Nuevo móvil» la liga a su usuario.
 */
type MemberRow = typeof members.$inferSelect;

export { MEMBER_COLORS };

/** Máximo de personas en el hogar (con y sin móvil). */
export const MAX_MEMBERS = 6;

/** Ids pendientes de registrar en el servidor (se añadieron sin conexión). */
export const OFFLINE_PENDING_KEY = 'miembros.sinMovil.pendientes';

/** No tiene móvil: no es «yo» y no tiene usuario. */
export function isOffline(m: Pick<MemberRow, 'isMe' | 'userId'>): boolean {
  return !m.isMe && !m.userId;
}

export function offlineMemberIds(db: Db): Set<string> {
  return new Set(
    db
      .select()
      .from(members)
      .where(isNull(members.deletedAt))
      .all()
      .filter(isOffline)
      .map((m) => m.id),
  );
}

export function pendingOfflineIds(db: Db): string[] {
  try {
    const v = JSON.parse(getLocal(db, OFFLINE_PENDING_KEY) ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function setPendingOfflineIds(db: Db, ids: string[]) {
  setLocal(db, OFFLINE_PENDING_KEY, ids.length ? JSON.stringify(ids) : null);
}

/** Añade una persona sin móvil. Solo un admin. Devuelve su id. */
export function addOfflineMember(db: Db, name: string, now: Date): string {
  const household = getHousehold(db);
  if (!household) throw new Error('No hay hogar');
  if (!isAdmin(db)) throw new Error('Solo un admin del hogar puede añadir personas');
  const clean = name.trim();
  if (!clean) throw new Error('Escribe un nombre');
  const people = db.select().from(members).where(isNull(members.deletedAt)).all();
  if (people.length >= MAX_MEMBERS) throw new Error(`Como mucho ${MAX_MEMBERS} personas`);
  if (people.some((p) => p.name.trim().toLowerCase() === clean.toLowerCase())) {
    throw new Error('Ya hay alguien con ese nombre');
  }
  const taken = new Set(people.map((p) => p.color));
  const color = MEMBER_COLORS.find((c) => !taken.has(c)) ?? MEMBER_COLORS[people.length % 5];
  const id = newId();
  // Siempre después de la persona más antigua (quien creó el hogar es la dueña): si se crea en el
  // mismo milisegundo, como en el alta en 5 pasos, el desempate por id podría cambiar la dueña.
  const oldest = people.reduce<string | null>(
    (min, p) => (min === null || p.createdAt < min ? p.createdAt : min),
    null,
  );
  const at = oldest && now.toISOString() <= oldest ? new Date(Date.parse(oldest) + 1) : now;
  const iso = at.toISOString();
  db.insert(members)
    .values({
      id,
      householdId: household.id,
      name: clean,
      color,
      isMe: false,
      userId: null,
      createdAt: iso,
      updatedAt: iso,
    })
    .run();
  setPendingOfflineIds(db, [...pendingOfflineIds(db), id]);
  // Entra en el reparto desde ya.
  assignPending(db, toISODate(now), now);
  return id;
}

/**
 * Quién hizo una tarea que se marca desde este móvil: la persona sin móvil a la que le tocaba,
 * si quien la marca es admin (la gestiona por ella); si no, quien la marca.
 */
export function completedBy(db: Db, taskId: string, meId: string): string {
  const task = db.select().from(tasks).where(eq(tasks.id, taskId)).get();
  const assignee = task?.assignedMemberId;
  if (!assignee || assignee === meId || task?.mode === 'joint') return meId;
  if (!offlineMemberIds(db).has(assignee) || !isAdmin(db)) return meId;
  return assignee;
}
