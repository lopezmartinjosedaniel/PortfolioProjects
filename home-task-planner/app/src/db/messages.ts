import { and, asc, eq, gt, isNull } from 'drizzle-orm';

import { cleanBody, parseChatDays, type ChatDays } from '@/domain/chat';
import { newId } from '@/lib/id';

import { isAdmin } from './admin';
import { getHousehold, getMe } from './repo';
import { householdSettings, messages } from './schema';
import type { Db } from './types';

/**
 * Mensajes del hogar (0.104, lienzo de UX 43). El servidor comprueba lo mismo (messages_who):
 * cada persona escribe como ella misma, nadie edita, cada cual borra lo suyo y quien
 * administra oculta cualquiera.
 */

/** Plazo de borrado de los mensajes, o null si están apagados (CH0, CH6). */
export function chatDays(db: Db): ChatDays | null {
  const household = getHousehold(db);
  if (!household) return null;
  const row = db
    .select({ chatDays: householdSettings.chatDays })
    .from(householdSettings)
    .where(eq(householdSettings.householdId, household.id))
    .get();
  return parseChatDays(row?.chatDays);
}

/** Enciende (con un plazo) o apaga (null) los mensajes. Solo quien administra. */
export function setChatDays(db: Db, days: ChatDays | null, now: Date) {
  const household = getHousehold(db);
  if (!household) throw new Error('No hay hogar');
  if (!isAdmin(db)) throw new Error('Solo quien administra el hogar cambia los mensajes');
  const iso = now.toISOString();
  db.insert(householdSettings)
    .values({
      id: household.id,
      householdId: household.id,
      chatDays: days,
      createdAt: iso,
      updatedAt: iso,
    })
    .onConflictDoUpdate({ target: householdSettings.id, set: { chatDays: days, updatedAt: iso } })
    .run();
}

/** Escribe un mensaje (opcionalmente sobre una tarea). Devuelve su id. */
export function sendMessage(db: Db, text: string, taskId: string | null, now: Date): string {
  const household = getHousehold(db);
  const me = getMe(db);
  if (!household || !me) throw new Error('No hay hogar');
  if (chatDays(db) === null) throw new Error('Los mensajes del hogar están apagados');
  const id = newId();
  const iso = now.toISOString();
  db.insert(messages)
    .values({
      id,
      householdId: household.id,
      memberId: me.id,
      body: cleanBody(text),
      taskId,
      createdAt: iso,
      updatedAt: iso,
    })
    .run();
  return id;
}

/** ¿Puede esta persona borrar (o, si no es suyo, ocultar) el mensaje? */
export function canDeleteMessage(db: Db, memberId: string): boolean {
  const me = getMe(db);
  return !!me && (me.id === memberId || isAdmin(db));
}

/** Borra el mensaje propio u oculta uno ajeno (quien administra). El texto se vacía. */
export function deleteMessage(db: Db, id: string, now: Date) {
  const me = getMe(db);
  const row = db.select().from(messages).where(eq(messages.id, id)).get();
  if (!me || !row || row.deletedAt) return;
  if (!canDeleteMessage(db, row.memberId)) throw new Error('Solo puedes borrar tus mensajes');
  const iso = now.toISOString();
  db.update(messages)
    .set({ body: '', deletedAt: iso, deletedBy: me.id, updatedAt: iso })
    .where(eq(messages.id, id))
    .run();
}

/** El hilo, del más antiguo al más reciente. */
export function messagesQuery(db: Db) {
  return db.select().from(messages).orderBy(asc(messages.createdAt), asc(messages.id));
}

/** Mensajes sin borrar sobre una tarea. */
export function taskMessagesQuery(db: Db, taskId: string) {
  return db
    .select()
    .from(messages)
    .where(and(eq(messages.taskId, taskId), isNull(messages.deletedAt)))
    .orderBy(asc(messages.createdAt));
}

/** Mensajes sin borrar después de `since` (para los avisos). */
export function messagesSince(db: Db, since: string) {
  return db
    .select()
    .from(messages)
    .where(and(isNull(messages.deletedAt), gt(messages.createdAt, since)))
    .orderBy(asc(messages.createdAt))
    .all();
}
